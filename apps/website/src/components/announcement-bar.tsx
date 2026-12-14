"use client";

import { ArrowUpRight, Monitor, Smartphone } from "lucide";
import { MorphIcon } from "morphicons/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { announcementConfig } from "../lib/announcements";
import styles from "./announcement-bar.module.css";

const { items, intervalMs, changelog } = announcementConfig;

export function AnnouncementBar() {
  const [{ active, previous }, setSlide] = useState({ active: 0, previous: -1 });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const autoplay = items.length > 1 && !reducedMotion && !hovered && !focused;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!autoplay) return;
    const timeout = window.setTimeout(() => {
      setSlide(({ active }) => ({
        active: (active + 1) % items.length,
        previous: active,
      }));
    }, intervalMs);
    return () => window.clearTimeout(timeout);
  }, [active, autoplay]);

  if (items.length === 0) return null;

  return (
    <section
      aria-label="Upcoming features"
      className="border-b border-border bg-surface-strong"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className="site-container flex min-h-[41px] items-center justify-center gap-2 sm:gap-3">
        <span className="shrink-0 rounded-control border border-border-strong px-1.5 py-1 font-mono text-[9px] leading-none font-medium tracking-[0.08em] sm:px-2 sm:text-[11px]">
          IN DEVELOPMENT
        </span>
        <div aria-hidden="true" className="flex shrink-0 items-end">
          <MorphIcon icon={Monitor} size={16} />
          <MorphIcon icon={Smartphone} size={12} />
        </div>
        <div
          aria-live={autoplay ? "off" : "polite"}
          aria-atomic="true"
          className="grid min-w-0 items-center overflow-hidden py-0.5 text-center text-xs leading-[14px] text-balance sm:text-sm sm:leading-5"
        >
          {items.map(({ id, message }, index) => (
            <p
              key={id}
              aria-hidden={index !== active}
              className={`${styles.slide} ${index === active ? (previous < 0 ? styles.active : styles.entering) : index === previous ? styles.leaving : ""}`}
            >
              {message}
            </p>
          ))}
        </div>
        {changelog && (
          <Link
            href={changelog.href}
            aria-label={changelog.label}
            className="grid size-6 shrink-0 place-items-center hover:text-accent-text"
          >
            <MorphIcon icon={ArrowUpRight} size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
    </section>
  );
}
