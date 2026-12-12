"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { docHref, type SearchDocument } from "../../lib/docs-links";

function excerpt(text: string, words: string[]) {
  const lower = text.toLowerCase();
  const firstMatch = Math.min(...words.map((word) => lower.indexOf(word)).filter((index) => index >= 0));
  const start = Number.isFinite(firstMatch) ? Math.max(0, firstMatch - 24) : 0;
  const end = Math.min(text.length, start + 130);
  return `${start ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}

export function DocSearch({ documents }: { documents: SearchDocument[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const results = useMemo(() => {
    const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return documents.flatMap((document) => {
      const title = document.title.toLowerCase();
      const category = document.category.toLowerCase();
      return document.sections.flatMap((section) => {
        const heading = section.title.toLowerCase();
        const body = section.body.toLowerCase();
        let score = 0;
        for (const word of words) {
          const weight = title.includes(word) ? 6 : heading.includes(word) ? 4 : body.includes(word) ? 2 : category.includes(word) ? 1 : 0;
          if (!weight) return [];
          score += weight;
        }
        return [{ document, section, score, href: `${docHref(document.path)}${section.id ? `#${section.id}` : ""}` }];
      }).sort((a, b) => b.score - a.score).slice(0, 1);
    }).sort((a, b) => b.score - a.score).slice(0, 8);
  }, [documents, query]);

  const visible = open && terms.length > 0;
  return (
    <form
      className="relative w-full min-w-0"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        if (visible && results[0]) {
          router.push(results[0].href);
          setOpen(false);
          setQuery("");
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <label htmlFor="docs-search" className="sr-only">Search documentation</label>
      <input
        id="docs-search"
        type="search"
        placeholder="Search documentation"
        className="min-h-11 w-full border border-border-strong bg-surface px-3 text-sm"
        value={query}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        aria-controls="docs-search-results"
        aria-describedby="docs-search-status"
      />
      <p id="docs-search-status" role="status" className="sr-only">
        {visible ? `${results.length} documentation results` : ""}
      </p>
      <div id="docs-search-results" hidden={!visible} className="absolute z-30 mt-1 max-h-[min(60vh,28rem)] w-full overflow-y-auto border border-border-strong bg-surface">
        {results.length ? (
          <ul className="divide-y divide-border">
            {results.map(({ document, section, href }) => (
              <li key={document.path}>
                <Link
                  href={href}
                  onClick={() => { setOpen(false); setQuery(""); }}
                  className="block px-3 py-3 text-sm hover:bg-surface-muted focus-visible:outline-offset-[-3px]"
                >
                  <span className="font-semibold">{document.title}</span>
                  {section.title && <span className="ml-2 text-accent-text">{section.title}</span>}
                  {section.body && <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{excerpt(section.body, terms)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="p-3 text-sm text-muted-foreground">No matching documentation.</p>}
      </div>
    </form>
  );
}
