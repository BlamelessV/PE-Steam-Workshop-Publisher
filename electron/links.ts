import { normalizeWorkshopId, PE_APP_ID } from './manifest.js';

// Only product links can leave the renderer. Never pass arbitrary protocols to the OS.
export function isAllowedLink(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
    const pathname = url.pathname.replace(/\/$/, '');
    if (url.hostname === 'github.com') {
      return /^\/BlamelessV\/PE-Steam-Workshop-Publisher(?:\/(?:releases|issues))?$/i.test(pathname);
    }
    if (url.hostname !== 'steamcommunity.com') return false;
    if (pathname === '/sharedfiles/filedetails') return !!normalizeWorkshopId(url.searchParams.get('id'));
    return pathname === '/sharedfiles/workshoplegalagreement' || pathname === '/app/' + PE_APP_ID + '/workshop';
  } catch {
    return false;
  }
}
