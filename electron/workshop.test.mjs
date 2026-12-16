// Run after tsc. No Electron, Steam client, credentials, game DLLs or network required.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { isAllowedLink } from '../dist-electron/links.js';
import {
  MANIFEST_MAX_BYTES, normalizeWorkshopId, PE_APP_ID, PREVIEW_MAX_BYTES, TARGET_GAME_VERSION, validateManifest,
} from '../dist-electron/manifest.js';
import { readPreview, scanModFolder } from '../dist-electron/scan.js';
import { createPublisher } from '../dist-electron/publish.js';

const manifest = {
  schemaVersion: 1, apiVersion: 1, name: 'Example', version: '1.0', entryType: 'Sample.Entry',
  entryAssembly: 'bin\\Sample.dll', requiredWorkshopItems: ['3833575233'],
};
const files = [
  { relativePath: 'pe-mod.json', size: 200 },
  { relativePath: 'bin/Sample.dll', size: 10 },
];
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const maxId = '18446744073709551615';

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(tmpdir(), 'pe-publisher-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await fs.mkdir(path.join(dir, 'bin'));
  await fs.writeFile(path.join(dir, 'bin', 'Sample.dll'), 'test only');
  await fs.writeFile(path.join(dir, 'pe-mod.json'), '\uFEFF' + JSON.stringify(manifest));
  return dir;
}

function request(folder) {
  return {
    appId: 4688700, contentFolder: folder, title: 'Title', description: 'Body',
    tags: ['Utility'], visibility: 2, changeNote: 'Test', previewFile: '', language: 'en',
  };
}

test('PE 3.0.0 keeps API and schema 1; gameVersion is not a loader requirement', () => {
  assert.equal(PE_APP_ID, 4688700);
  assert.equal(TARGET_GAME_VERSION, '3.0.0');
  assert.deepEqual(validateManifest(manifest, files), { errors: [], warnings: [] });
  const older = validateManifest({ ...manifest, gameVersion: '1.3.0' }, files);
  assert.equal(older.errors.length, 0);
  assert.match(older.warnings[0], /3\.0\.0/);
  for (const change of [{ schemaVersion: 2 }, { apiVersion: 3 }, { version: 3 }, { name: '' }, { entryType: ' ' }]) {
    assert.ok(validateManifest({ ...manifest, ...change }, files).errors.length);
  }
});

test('missing root manifest blocks code and nested packages; warn only for data-only files', () => {
  assert.ok(validateManifest(null, []).errors.length);
  assert.ok(validateManifest(null, [files[1], { relativePath: 'mod.json', size: 32 }]).errors.length);
  assert.ok(validateManifest(null, [{ relativePath: 'nested/pe-mod.json', size: 1 }]).errors.length);
  const data = validateManifest(null, [{ relativePath: 'data.cfg', size: 1 }]);
  assert.equal(data.errors.length, 0);
  assert.ok(data.warnings.length);
});

test('reject unsafe entry paths, nonexistent DLLs and empty files', () => {
  for (const entryAssembly of ['../Sample.dll', '/bin/Sample.dll', 'D:\\Sample.dll', 'bin//Sample.dll',
    'bin/./Sample.dll', 'bin/ /Sample.dll', 'x:y.dll', 'bin/Sample.exe', 'other.dll', null]) {
    assert.ok(validateManifest({ ...manifest, entryAssembly }, files).errors.length, String(entryAssembly));
  }
  assert.ok(validateManifest(manifest, [files[0], { ...files[1], size: 0 }]).errors.length);
});

test('dependency and update IDs are exact, nonzero uint64 strings', () => {
  assert.equal(normalizeWorkshopId(' 0012 '), '12');
  assert.equal(normalizeWorkshopId(maxId), maxId);
  assert.deepEqual(validateManifest({ ...manifest, requiredWorkshopItems: [maxId] }, files).errors, []);
  for (const requiredWorkshopItems of ['12', ['01', '1'], [1], ['0'], ['18446744073709551616'], ['1e4']]) {
    assert.ok(validateManifest({ ...manifest, requiredWorkshopItems }, files).errors.length);
  }
});

test('native scan favors root pe-mod.json with UTF-8 BOM, normalized entry and actual preview', async t => {
  const dir = await fixture(t);
  await fs.writeFile(path.join(dir, 'manifest.json'), '{"name":"Wrong"}');
  const preview = path.join(dir, 'preview.png');
  await fs.writeFile(preview, png);
  const scan = await scanModFolder(dir, 'fr');
  assert.deepEqual(scan.errors, []);
  assert.equal(scan.fileCount, 4);
  assert.equal(scan.detectedManifest.name, 'Example');
  assert.equal(scan.detectedDllName, 'bin/Sample.dll');
  assert.equal(scan.detectedPreviewPath, preview);
  assert.equal(scan.detectedPreviewSize, png.length);
  assert.equal(scan.detectedPreviewDataUrl, 'data:image/png;base64,' + png.toString('base64'));
});

test('exact manifest byte boundary and malformed JSON; no fallback to generic manifest', async t => {
  const dir = await fixture(t);
  const file = path.join(dir, 'pe-mod.json');
  const json = JSON.stringify(manifest).padEnd(MANIFEST_MAX_BYTES);
  await fs.writeFile(file, json);
  assert.deepEqual((await scanModFolder(dir)).errors, []);
  await fs.writeFile(file, json + ' ');
  assert.match((await scanModFolder(dir, 'en')).errors[0], /65,536/);
  await fs.writeFile(path.join(dir, 'mod.json'), json);
  for (const invalid of ['{', 'null', '[]']) {
    await fs.writeFile(file, invalid);
    assert.match((await scanModFolder(dir, 'fr')).errors[0], /JSON/);
  }
});

test('unsafe links are not followed, even if they lead back to the same folder', async t => {
  const dir = await fixture(t);
  const link = path.join(dir, 'link');
  await fs.symlink(dir, link, process.platform === 'win32' ? 'junction' : 'dir');
  assert.match((await scanModFolder(dir, 'en')).errors[0], /links/);
  await assert.rejects(scanModFolder(link, 'en'), /not a link/);
});

test('version control and credential names block upload without scanning their contents', async t => {
  const dir = await fixture(t);
  await fs.mkdir(path.join(dir, '.git'));
  await fs.writeFile(path.join(dir, '.git', 'config'), 'placeholder');
  await fs.writeFile(path.join(dir, '.env.local'), 'placeholder');
  const scan = await scanModFolder(dir, 'en');
  assert.match(scan.errors[0], /credential/);
  assert.equal(scan.fileCount, 2);
  assert.ok(validateManifest(manifest, [...files, { relativePath: 'sub/a.pem', size: 20 }]).errors.length);
  const publish = createPublisher(() => assert.fail('Unexpected Steam initialization'), () => {});
  assert.match((await publish(request(dir))).error, /credential/);
});

test('only previews smaller than 1 MiB with matching image header are accepted', async t => {
  const dir = await fixture(t);
  const file = path.join(dir, 'preview.png');
  await fs.writeFile(file, 'invalid');
  await assert.rejects(readPreview(file, 'en'), /extension/);
  await fs.writeFile(file, png);
  await fs.truncate(file, PREVIEW_MAX_BYTES);
  await assert.rejects(readPreview(file, 'en'), /smaller/);
  const scan = await scanModFolder(dir);
  assert.equal(scan.detectedPreviewPath, null);
  assert.ok(scan.warnings.length);
  await fs.truncate(file, PREVIEW_MAX_BYTES - 1);
  assert.equal((await readPreview(file)).size, PREVIEW_MAX_BYTES - 1);
});

test('preflight rejects bad payloads, stale folders and self-dependency before any SDK operation', async t => {
  const dir = await fixture(t);
  const attempts = [];
  const publish = createPublisher(id => { attempts.push(id); }, () => {});
  for (const change of [{ appId: 123 }, { visibility: 4 }, { publishedFileId: '0' }, { publishedFileId: 'NaN' },
    { publishedFileId: '3833575233' }, { title: 'Я'.repeat(65) }, { description: 'A'.repeat(8000) },
    { previewFile: path.join(dir, 'missing.png') }, { tags: ['x\0'] }, { tags: ['x'.repeat(1025)] }]) {
    const result = await publish({ ...request(dir), ...change });
    assert.equal(result.success, false);
  }
  await fs.unlink(path.join(dir, 'bin', 'Sample.dll'));
  assert.match((await publish(request(dir))).error, /DLL/);
  assert.deepEqual(attempts, []);
});

test('SDK create/update is awaited, passes the configured fields and surfaces the agreement flag', async t => {
  const dir = await fixture(t);
  const payload = { ...request(dir), previewFile: path.join(dir, 'preview.png') };
  await fs.writeFile(payload.previewFile, png);
  const calls = [];
  const publish = createPublisher(appId => ({
    createItem: async id => { calls.push([appId, id]); return { itemId: BigInt(maxId), needsToAcceptAgreement: true }; },
    updateItem: async (...args) => { calls.push(args); return { itemId: args[0], needsToAcceptAgreement: false }; },
  }), () => {});
  const result = await publish(payload);
  assert.equal(result.success, true);
  assert.equal(result.publishedFileId, maxId);
  assert.equal(result.needsToAcceptAgreement, true);
  assert.equal(result.workshopUrl, 'https://steamcommunity.com/sharedfiles/filedetails/?id=' + maxId);
  assert.deepEqual(calls, [[4688700, 4688700], [BigInt(maxId), {
    title: 'Title', description: 'Body', contentPath: dir, previewPath: payload.previewFile,
    tags: ['Utility'], visibility: 2, changeNote: 'Test',
  }, 4688700]]);
});

test('partial creation preserves the ID; retry updates the same item without a duplicate', async t => {
  const dir = await fixture(t);
  let created = 0;
  let updated = 0;
  const publish = createPublisher(() => ({
    createItem: async () => { created++; return { itemId: 614n }; },
    updateItem: async id => {
      if (++updated === 1) throw new Error('test interruption');
      return { itemId: id, needsToAcceptAgreement: true };
    },
  }), () => {});
  const first = await publish(request(dir));
  assert.equal(first.success, false);
  assert.equal(first.publishedFileId, '614');
  assert.equal(first.error, 'test interruption');
  const retry = await publish({ ...request(dir), publishedFileId: first.publishedFileId });
  assert.equal(retry.success, true);
  assert.equal(retry.needsToAcceptAgreement, true);
  assert.equal(created, 1);
  assert.equal(updated, 2);
});

test('concurrent submission never starts a second SDK operation', async t => {
  const dir = await fixture(t);
  let calls = 0;
  const publish = createPublisher(() => ({
    updateItem: async id => { calls++; return { itemId: id }; },
  }), () => {});
  const payload = { ...request(dir), publishedFileId: maxId };
  const first = publish(payload);
  assert.equal((await publish(payload)).success, false);
  assert.equal((await first).success, true);
  assert.equal(calls, 1);
});

test('only expected Steam community and project pages may leave Electron', () => {
  for (const url of ['https://steamcommunity.com/sharedfiles/workshoplegalagreement',
    'https://steamcommunity.com/sharedfiles/filedetails/?id=123', 'https://steamcommunity.com/app/4688700/workshop/',
    'https://github.com/BlamelessV/PE-Steam-Workshop-Publisher']) {
    assert.equal(isAllowedLink(url), true);
  }
  for (const url of ['garbage', 'steam://run/4688700', 'http://steamcommunity.com/app/4688700/workshop/',
    'https://other.invalid/', 'https://steamcommunity.com/sharedfiles/filedetails/?id=0',
    'https://github.com/Someone/Else']) assert.equal(isAllowedLink(url), false);
});
