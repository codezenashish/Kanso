import { parseStableRelease } from "../../../lib/downloads";

const latestReleaseApi = "https://api.github.com/repos/codezenashish/Kanso/releases/latest";

async function latestRelease() {
  const token = process.env.KANSO_RELEASES_TOKEN;
  const response = await fetch(latestReleaseApi, {
    headers: {
      Accept: "application/vnd.github+json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    next: { revalidate: 300 },
    signal: AbortSignal.timeout(8_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Release API unavailable");
  const release = parseStableRelease(await response.json());
  if (!release) throw new Error("Unexpected release metadata");
  return release;
}

export async function GET(request: Request) {
  const assetId = new URL(request.url).searchParams.get("asset");
  try {
    const release = await latestRelease();
    if (assetId === null) return Response.json({ release });

    const installer = release?.installers.find(({ id }) => String(id) === assetId);
    if (!installer) {
      return Response.json({ error: "This installer is no longer listed in the latest release." }, { status: 404 });
    }

    // Check GitHub's asset redirect without transferring the installer through this server.
    const response = await fetch(installer.url, {
      method: "HEAD",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok && ![301, 302, 303, 307, 308].includes(response.status)) {
      return Response.json({ error: "GitHub could not start this download. Try again or open the release page." }, { status: 502 });
    }
    return Response.json({ url: installer.url });
  } catch {
    return Response.json({ error: "GitHub Releases is temporarily unavailable. Try again in a moment." }, { status: 503 });
  }
}
