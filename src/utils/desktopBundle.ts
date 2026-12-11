export interface BundleFilePreview {
  path: string;
  size: number;
}

export function getDesktopBundleEntries(): Array<{ path: string; content: string }> {
  return [];
}

export function listDesktopBundleSummary(): BundleFilePreview[] {
  return [];
}

export function downloadDesktopProjectZip() {
  // Desktop build already runs natively inside Electron.
}
