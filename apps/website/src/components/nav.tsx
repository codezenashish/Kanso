"use client";

import { Menu, X } from "lucide";
import { MorphIcon } from "morphicons/react";
import Link from "next/link";
import { useId, useRef, useState } from "react";

const repositoryUrl = "https://github.com/codezenashish/Kanso";

const navigation = [
  { label: "Features", href: "#features" },
  { label: "Data & backups", href: "#data-and-backups" },
  { label: "Install", href: "#install" },
  { label: "Docs", href: "/docs" },
];

export function Nav({ documentation = false }: { documentation?: boolean }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const menuButton = useRef<HTMLButtonElement>(null);

  return (
    <header className="border-b border-border">
      <nav
        aria-label="Main navigation"
        className="site-container grid grid-cols-[1fr_auto_auto] items-center gap-x-2 py-2 text-sm md:grid-cols-[1fr_auto_1fr] md:gap-x-4"
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpen(false);
            menuButton.current?.focus();
          }
        }}
      >
        <Link href="/" className="col-start-1 row-start-1 inline-flex min-h-11 w-fit items-center gap-2 font-semibold tracking-tight" onClick={() => setOpen(false)}>
          <span aria-hidden="true" className="site-brand-logo size-6 shrink-0" />
          <span className="inline-flex items-baseline gap-[0.055em] text-lg font-bold tracking-[-0.085em]">
            KANSO
            <span aria-hidden="true" className="size-[0.115em] shrink-0 bg-accent" />
          </span>
        </Link>
        <button
          ref={menuButton}
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((current) => !current)}
          className="col-start-3 row-start-1 grid size-11 cursor-pointer place-items-center border border-border-strong hover:bg-surface-muted md:hidden"
        >
          <MorphIcon icon={open ? X : Menu} size={20} spring="smooth" reducedMotion="user" aria-hidden="true" />
        </button>
        <ul
          id={menuId}
          className={`${open ? "flex" : "hidden"} col-span-3 col-start-1 row-start-2 flex-col border-t border-border text-muted-foreground md:col-span-1 md:col-start-2 md:row-start-1 md:flex md:flex-row md:gap-x-6 md:border-0`}
        >
          {navigation.map(({ label, href }) => (
            <li key={href}>
              <Link
                href={documentation && href.startsWith("#") ? `/${href}` : href}
                aria-current={documentation && href === "/docs" ? "location" : undefined}
                onClick={() => setOpen(false)}
                className="site-link inline-flex min-h-11 w-full items-center aria-[current=location]:text-accent-text"
              >
                {label}
              </Link>
            </li>
          ))}
          <li className="md:hidden">
            <a href={repositoryUrl} onClick={() => setOpen(false)} className="site-link inline-flex min-h-11 w-full items-center">GitHub</a>
          </li>
        </ul>
        <div className="col-start-2 row-start-1 flex items-center justify-end gap-2 md:col-start-3 md:gap-4">
          <a href={repositoryUrl} className="site-link hidden min-h-11 items-center md:inline-flex">GitHub</a>
          <Link href={documentation ? "/#install" : "#install"} className="site-button site-button-primary" onClick={() => setOpen(false)}>Download</Link>
        </div>
      </nav>
    </header>
  );
}
