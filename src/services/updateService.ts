import Constants from 'expo-constants';

const GITHUB_REPO = 'Xerman09/vos-general-service-monitoring-app';
const RELEASES_LATEST_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;

export interface AppUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  releaseTitle: string;
  releaseNotes: string;
  downloadUrl: string;
  publishedAt: string | null;
}

interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
}

interface GitHubLatestRelease {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

function normalizeVersion(raw: string): string {
  return raw.trim().replace(/^v/i, '');
}

/**
 * Returns true when `remote` is strictly newer than `current` (semver x.y.z comparison).
 */
export function isNewerVersion(remote: string, current: string): boolean {
  const rParts = normalizeVersion(remote)
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const cParts = normalizeVersion(current)
    .split('.')
    .map((n) => parseInt(n, 10) || 0);

  const maxLen = Math.max(rParts.length, cParts.length, 3);
  for (let i = 0; i < maxLen; i++) {
    const r = rParts[i] ?? 0;
    const c = cParts[i] ?? 0;
    if (r > c) return true;
    if (r < c) return false;
  }
  return false;
}

export function getInstalledVersion(): string {
  return Constants.expoConfig?.version ?? '1.0.0';
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  const currentVersion = getInstalledVersion();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    let res: Response;
    try {
      res = await fetch(RELEASES_LATEST_URL, {
        headers: {
          Accept: 'application/vnd.github+json',
        },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    if (!res.ok) {
      return null;
    }

    const release = (await res.json()) as GitHubLatestRelease;
    if (!release.tag_name || release.draft) {
      return null;
    }

    const latestVersion = normalizeVersion(release.tag_name);
    if (!isNewerVersion(latestVersion, currentVersion)) {
      return null;
    }

    const apkAsset = Array.isArray(release.assets)
      ? release.assets.find((a) => a.name.toLowerCase().endsWith('.apk'))
      : undefined;

    const downloadUrl =
      apkAsset?.browser_download_url ??
      release.html_url ??
      `https://github.com/${GITHUB_REPO}/releases/latest`;

    return {
      currentVersion,
      latestVersion,
      releaseTitle: release.name?.trim() || `Version ${latestVersion}`,
      releaseNotes:
        release.body?.trim() ||
        'A new version of VOS General Service Monitoring is ready to install.',
      downloadUrl,
      publishedAt: release.published_at ?? null,
    };
  } catch {
    return null;
  }
}
