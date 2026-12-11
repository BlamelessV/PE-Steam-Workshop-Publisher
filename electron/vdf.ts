export interface VdfWorkshopPayload {
  appId: number;
  publishedFileId?: string;
  contentFolder: string;
  previewFile: string;
  visibility: 0 | 1 | 2 | 3;
  title: string;
  description: string;
  changeNote: string;
}

function escapeVdfValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r\n/g, '\n');
}

export function buildWorkshopVdf(payload: VdfWorkshopPayload): string {
  const itemId = payload.publishedFileId?.trim() || '0';
  const lines = [
    '"workshopitem"',
    '{',
    `\t"appid"\t\t"${payload.appId}"`,
    `\t"publishedfileid"\t\t"${escapeVdfValue(itemId)}"`,
    `\t"contentfolder"\t\t"${escapeVdfValue(payload.contentFolder)}"`,
    `\t"previewfile"\t\t"${escapeVdfValue(payload.previewFile)}"`,
    `\t"visibility"\t\t"${payload.visibility}"`,
    `\t"title"\t\t"${escapeVdfValue(payload.title)}"`,
    `\t"description"\t\t"${escapeVdfValue(payload.description)}"`,
    `\t"changenote"\t\t"${escapeVdfValue(payload.changeNote || 'Initial release')}"`,
    '}',
  ];
  return lines.join('\n');
}
