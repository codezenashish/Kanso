export const releasesUrl = "https://github.com/codezenashish/Kanso/releases";

export const platforms = {
  windows: { label: "Windows", requirements: "Windows 10 or later with Microsoft Edge WebView2. Setup can download the runtime if it is missing." },
  linux: { label: "Linux", requirements: "A distribution compatible with the Ubuntu 22.04 build baseline (glibc 2.35 or newer). Choose a package format supported by your distribution." },
  macos: { label: "macOS", requirements: "macOS 12 or later. Choose the installer for Apple Silicon or Intel." },
} as const;

export const formats = {
  exe: { platform: "windows", label: "Setup (.exe)", install: "Open the downloaded setup file and follow the prompts." },
  msi: { platform: "windows", label: "Windows Installer (.msi)", install: "Open the downloaded MSI and follow the prompts." },
  appimage: { platform: "linux", label: "AppImage", install: "In your file manager, open Properties, allow the file to run as a program, then open it. If FUSE is unavailable, choose a package for your distribution instead." },
  deb: { platform: "linux", label: "Debian / Ubuntu (.deb)", install: "Open the package in your distribution’s software installer. GTK 3 and WebKitGTK 4.1 are installed as package dependencies." },
  rpm: { platform: "linux", label: "RPM (.rpm)", install: "Open the package in your RPM-based distribution’s software installer. Your distribution must provide GTK 3 and WebKitGTK 4.1." },
  dmg: { platform: "macos", label: "Disk image (.dmg)", install: "Open the disk image and drag Kanso to Applications." },
} as const;

export type Platform = keyof typeof platforms;
export type Format = keyof typeof formats;
export type Architecture = "x64" | "arm64" | "x86" | "universal";
export type Installer = { id: number; format: Format; architecture: Architecture; bytes: number; url: string };
export type Release = { version: string; url: string; installers: Installer[] };
export type Device = { platform: Platform | null; architecture: Architecture | null };

export const platformOrder: Platform[] = ["windows", "linux", "macos"];
const formatOrder: Format[] = ["exe", "msi", "appimage", "deb", "rpm", "dmg"];

export function architectureLabel(architecture: Architecture, platform: Platform) {
  if (platform === "macos") {
    if (architecture === "arm64") return "Apple Silicon (ARM64)";
    if (architecture === "x64") return "Intel (x64)";
  }
  return { x64: "x64", arm64: "ARM64", x86: "x86", universal: "Intel + Apple Silicon" }[architecture];
}

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assetArchitecture(name: string): Architecture | null {
  if (/(?:^|[_.-])universal(?:2)?(?=[_.-]|$)/i.test(name)) return "universal";
  if (/(?:^|[_.-])(?:aarch64|arm64)(?=[_.-]|$)/i.test(name)) return "arm64";
  if (/(?:^|[_.-])(?:x86_64|amd64|x64)(?=[_.-]|$)/i.test(name)) return "x64";
  if (/(?:^|[_.-])(?:i[3-6]86|x86)(?=[_.-]|$)/i.test(name)) return "x86";
  return null;
}

export function parseStableRelease(data: unknown): Release | null {
  if (!isRecord(data) || data.draft !== false || data.prerelease !== false ||
      typeof data.tag_name !== "string" || !/^v?(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(data.tag_name) ||
      !Array.isArray(data.assets)) return null;

  const tag = data.tag_name;
  const installers: Installer[] = [];
  for (const asset of data.assets) {
    if (!isRecord(asset) || asset.state !== "uploaded" || typeof asset.name !== "string" ||
        typeof asset.id !== "number" || !Number.isSafeInteger(asset.id) || asset.id <= 0 ||
        typeof asset.size !== "number" || !Number.isSafeInteger(asset.size) || asset.size <= 0 ||
        asset.browser_download_url !== `${releasesUrl}/download/${tag}/${encodeURIComponent(asset.name)}`) continue;

    const name = asset.name;
    const format = formatOrder.find((candidate) => name.toLowerCase().endsWith(`.${candidate}`));
    const architecture = assetArchitecture(name);
    if (!format || !architecture || (architecture === "universal" && format !== "dmg") ||
        (architecture === "x86" && format === "dmg")) continue;
    installers.push({ id: asset.id, format, architecture, bytes: asset.size, url: asset.browser_download_url });
  }
  installers.sort((a, b) => formatOrder.indexOf(a.format) - formatOrder.indexOf(b.format) || a.id - b.id);
  return { version: tag.replace(/^v/, ""), url: `${releasesUrl}/tag/${tag}`, installers };
}

type Hints = { platform?: string; mobile?: boolean; architecture?: string; bitness?: string };

export function detectDevice(userAgent: string, touchPoints: number, hints?: Hints): Device {
  if (hints?.mobile || /Android|iPhone|iPad|iPod|CrOS/i.test(userAgent) ||
      (/Macintosh/i.test(userAgent) && touchPoints > 1)) return { platform: null, architecture: null };

  const os = hints?.platform || userAgent;
  const platform = /Windows/i.test(os) ? "windows" : /Mac/i.test(os) ? "macos" : /Linux/i.test(os) ? "linux" : null;
  let architecture: Architecture | null = null;
  if (hints?.architecture === "arm") architecture = hints.bitness === "64" ? "arm64" : null;
  else if (hints?.architecture === "x86") architecture = hints.bitness === "64" ? "x64" : hints.bitness === "32" ? "x86" : null;
  else if (platform !== "macos") {
    if (/\b(?:aarch64|arm64)\b/i.test(userAgent)) architecture = "arm64";
    else if (/\b(?:x86_64|x64|amd64|Win64|WOW64)\b/i.test(userAgent)) architecture = "x64";
    else if (/\bi[3-6]86\b/i.test(userAgent)) architecture = "x86";
  }
  return { platform, architecture };
}

export function recommendedInstaller(installers: Installer[], device: Device) {
  if (!device.platform) return undefined;
  return installers.find((asset) => formats[asset.format].platform === device.platform &&
    (asset.architecture === device.architecture || asset.architecture === "universal"));
}
