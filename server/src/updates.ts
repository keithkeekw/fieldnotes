import { APP_VERSION, GITHUB_REPO, type UpdateStatus } from "@fieldnotes/shared";

const CACHE_TTL_MS = 60 * 60 * 1000;
const RELEASES_URL = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=10`;

interface GithubRelease {
  tag_name?: string;
  name?: string;
  html_url?: string;
  published_at?: string;
  draft?: boolean;
}

interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

let cached: { at: number; status: UpdateStatus } | null = null;

export function parseVersion(input: string): ParsedVersion | null {
  const normalized = input.trim().replace(/^v/i, "");
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(normalized);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ? match[4].split(".") : [],
  };
}

function comparePrerelease(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 0;
  if (a.length === 0) return 1;
  if (b.length === 0) return -1;
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index += 1) {
    const left = a[index];
    const right = b[index];
    if (left === undefined) return -1;
    if (right === undefined) return 1;
    if (left === right) continue;
    const leftNumeric = /^\d+$/.test(left);
    const rightNumeric = /^\d+$/.test(right);
    if (leftNumeric && rightNumeric) return Number(left) > Number(right) ? 1 : -1;
    if (leftNumeric) return -1;
    if (rightNumeric) return 1;
    return left > right ? 1 : -1;
  }
  return 0;
}

export function compareVersions(latest: string, current: string): number {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return 0;
  if (a.major !== b.major) return a.major > b.major ? 1 : -1;
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
  return comparePrerelease(a.prerelease, b.prerelease);
}

function noUpdate(currentVersion = APP_VERSION): UpdateStatus {
  return {
    currentVersion,
    latestVersion: null,
    updateAvailable: false,
    releaseUrl: null,
    releaseName: null,
    publishedAt: null,
  };
}

export async function checkForUpdates(fetchImpl: typeof fetch = fetch): Promise<UpdateStatus> {
  try {
    const response = await fetchImpl(RELEASES_URL, {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": `FieldNotes/${APP_VERSION}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return noUpdate();
    const releases = (await response.json()) as GithubRelease[];
    if (!Array.isArray(releases)) return noUpdate();
    const release = releases.find((item) => !item.draft && item.tag_name && item.html_url && parseVersion(item.tag_name));
    if (!release || !release.tag_name || !release.html_url) return noUpdate();
    return {
      currentVersion: APP_VERSION,
      latestVersion: release.tag_name.replace(/^v/i, ""),
      updateAvailable: compareVersions(release.tag_name, APP_VERSION) > 0,
      releaseUrl: release.html_url,
      releaseName: release.name?.trim() || release.tag_name,
      publishedAt: release.published_at ?? null,
    };
  } catch {
    return noUpdate();
  }
}

export async function getUpdateStatus(): Promise<UpdateStatus> {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.status;
  const status = await checkForUpdates();
  cached = { at: Date.now(), status };
  return status;
}
