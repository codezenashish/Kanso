"use client";

import Link from "next/link";
import { useEffect, useState, type MouseEvent } from "react";
import {
  architectureLabel, detectDevice, fileSize, formats, platformOrder, platforms,
  recommendedInstaller, releasesUrl, type Device, type Installer, type Platform, type Release,
} from "../lib/downloads";

type ClientHints = {
  platform: string;
  mobile: boolean;
  getHighEntropyValues(keys: string[]): Promise<{ architecture?: string; bitness?: string }>;
};

function PlatformIcon({ platform }: { platform: Platform }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {platform === "windows" && <path d="M3 5.5 21 3v18L3 18.5zM3 12h18M11 4.5v15" />}
      {platform === "macos" && <path d="M15 3c-.2 1.7-1.2 2.8-2.8 3M17.8 12c0-1.4.8-2.6 2-3.3-1.1-1.5-2.6-2-3.9-2-1.6 0-2.4.8-3.6.8-1.1 0-2.1-.8-3.4-.8-2.5 0-4.6 2.1-4.6 5.3 0 3.7 2.4 7.8 4.3 7.8 1 0 2-.7 3.6-.7s2.5.7 3.6.7c1.6 0 3-2.3 3.8-4.4a3.8 3.8 0 0 1-1.8-3.4Z" />}
      {platform === "linux" && <path d="M8 16c-2-1-.6-4.5 1.2-6.2L9.5 7a2.5 2.5 0 0 1 5 0l.3 2.8C16.6 11.5 18 15 16 16M10.5 9.2 12 10l1.5-.8M9 17l-3 1.3a.8.8 0 0 0 .3 1.5H11l1-1 1 1h4.7a.8.8 0 0 0 .3-1.5L15 17" />}
    </svg>
  );
}

export function Downloads() {
  const [request, setRequest] = useState(0);
  const [catalog, setCatalog] = useState<{ release: Release | null; failed: boolean }>();
  const [device, setDevice] = useState<Device>({ platform: null, architecture: null });
  const [selection, setSelection] = useState<Platform>();
  const [selectedInstaller, setSelectedInstaller] = useState<number>();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const ua = navigator.userAgent;
    const touch = navigator.maxTouchPoints;
    const hints = (navigator as Navigator & { userAgentData?: ClientHints }).userAgentData;
    let active = true;
    function update(hardware?: { architecture?: string; bitness?: string }) {
      if (active) setDevice(detectDevice(ua, touch, hints && {
        platform: hints.platform, mobile: hints.mobile, ...hardware,
      }));
    }
    // Defer the initial result until the browser has supplied its available CPU hints.
    if (hints) {
      void hints.getHighEntropyValues(["architecture", "bitness"]).then(update, () => update());
    } else {
      queueMicrotask(() => update());
    }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/downloads", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Release lookup failed");
        const data: { release: Release | null } = await response.json();
        if (!controller.signal.aborted) setCatalog({ release: data.release, failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setCatalog({ release: null, failed: true });
      });
    return () => controller.abort();
  }, [request]);

  const release = catalog?.release;
  const platform = selection ?? device.platform;
  const options = release?.installers.filter((installer) => formats[installer.format].platform === platform) ?? [];
  const deviceMatch = !selection || selection === device.platform
    ? recommendedInstaller(options, device)
    : undefined;
  const installer = options.find(({ id }) => id === selectedInstaller) ?? deviceMatch;

  function retry() {
    setCatalog(undefined);
    setSelectedInstaller(undefined);
    setMessage("");
    setRequest((previous) => previous + 1);
  }

  async function download(event: MouseEvent<HTMLAnchorElement>, asset: Installer) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setMessage("");
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(`/api/downloads?asset=${asset.id}`, { signal: controller.signal });
      const result: { url?: string; error?: string } = await response.json();
      if (!response.ok || result.url !== asset.url) {
        setMessage(result.error ?? "Couldn’t start the download. Try again or open GitHub Releases.");
        return;
      }
      setMessage("If your browser doesn’t start the download, try again from the release page.");
      window.location.assign(result.url);
    } catch {
      setMessage("Couldn’t reach the download service. Try again or open GitHub Releases.");
    } finally {
      window.clearTimeout(timeout);
      setPending(false);
    }
  }

  return (
    <section id="install" aria-labelledby="install-heading" className="site-container site-section">
      <div className="border-t border-border-strong pt-4">
        <p className="site-label text-muted-foreground">Install / Desktop</p>
        <h2 id="install-heading" className="site-heading mt-6">Get Kanso Notes.</h2>
        <p className="site-copy mt-3">Choose an installer for your computer.</p>
      </div>

      <div className="site-grid mt-8 gap-y-6 border border-border bg-surface p-5 sm:p-6">
        <div className="col-span-4 md:col-span-3 lg:col-span-6">
          <p className="site-label text-muted-foreground">{release ? `Stable release / v${release.version}` : "Stable release"}</p>
          {installer && platform ? (
            <div className="mt-4">
              <a
                href={installer.url}
                onClick={(event) => void download(event, installer)}
                aria-disabled={pending || undefined}
                className="site-button site-button-primary"
              >
                <PlatformIcon platform={platform} />
                {pending ? "Checking download…" : `Download for ${platforms[platform].label}`}
              </a>
              <p className="mt-3 font-mono text-xs leading-relaxed text-muted-foreground">
                {formats[installer.format].label} · {architectureLabel(installer.architecture, platform)} · {fileSize(installer.bytes)}
              </p>
              <p className="site-copy mt-3">{formats[installer.format].install}</p>
            </div>
          ) : (
            <p className="site-copy mt-4" role="status">
              {!catalog ? "Checking GitHub Releases…" :
                catalog.failed ? "Couldn’t load the release from GitHub." :
                !release ? "No stable release has been published yet." :
                !release.installers.length ? "This release has no desktop installers." :
                !platform ? "Select your operating system to see its installers." :
                !options.length ? `No ${platforms[platform].label} installer is available for this release.` :
                "Choose an installer that matches your computer’s architecture."}
            </p>
          )}
          {catalog?.failed && <button type="button" onClick={retry} className="site-button mt-4">Retry release lookup</button>}
          <p className="site-copy mt-3 empty:hidden" role="status">{message}</p>
          <a className="site-link mt-4 inline-block text-sm text-accent-text" href={release?.url ?? releasesUrl}>
            {release ? "Release notes and assets on GitHub" : "Browse GitHub Releases"}
          </a>
        </div>

        <div className="col-span-4 space-y-4 md:col-span-3 lg:col-span-5 lg:col-start-8">
          <label className="block">
            <span className="site-label block text-muted-foreground">Operating system</span>
            <select
              className="mt-2 min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-sm"
              value={platform ?? ""}
              onChange={(event) => {
                setSelection(event.target.value as Platform);
                setSelectedInstaller(undefined);
                setMessage("");
              }}
            >
              <option value="" disabled>Select an operating system</option>
              {platformOrder.map((item) => (
                <option key={item} value={item}>{platforms[item].label}</option>
              ))}
            </select>
          </label>

          {!!options.length && platform && (
            <label className="block">
              <span className="site-label block text-muted-foreground">Installer</span>
              <select
                className="mt-2 min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-sm"
                value={installer?.id ?? ""}
                onChange={(event) => {
                  setSelectedInstaller(Number(event.target.value));
                  setMessage("");
                }}
              >
                <option value="" disabled>Select format and architecture</option>
                {options.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formats[item.format].label} · {architectureLabel(item.architecture, platform)} · {fileSize(item.bytes)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {platform && (
            <div className="border-t border-border pt-3">
              <p className="site-label text-muted-foreground">System requirements</p>
              <p className="site-copy mt-1">{platforms[platform].requirements}</p>
            </div>
          )}
        </div>
      </div>

      <details className="mt-6 border-t border-border pt-3">
        <summary className="site-link w-fit cursor-pointer text-sm font-medium">Developer builds and installation</summary>
        <p className="site-copy mt-2">
          See the <Link className="site-link text-accent-text" href="/docs/developer-guide/building-from-source">source build guide</Link> or the{" "}
          <Link className="site-link text-accent-text" href="/docs/developer-guide/building-from-source#arch-linux">Arch Linux packaging instructions</Link>.
        </p>
      </details>
    </section>
  );
}
