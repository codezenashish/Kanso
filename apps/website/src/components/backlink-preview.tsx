"use client";

import { useId, useState } from "react";

const notes = [
  { id: "draft", title: "Draft", x: 6, y: 5 },
  { id: "index", title: "Index", x: 6, y: 43 },
  { id: "field-notes", title: "Field notes", x: 200, y: 5 },
  { id: "reference", title: "Reference", x: 200, y: 43 },
] as const;

type NoteId = (typeof notes)[number]["id"];
const links: { from: NoteId; to: NoteId; path: string }[] = [
  { from: "draft", to: "field-notes", path: "M100 13H198" },
  { from: "index", to: "field-notes", path: "M100 55C146 55 148 23 198 23" },
  { from: "field-notes", to: "reference", path: "M247 29V41" },
];

export function BacklinkPreview() {
  const id = useId();
  const [hovered, setHovered] = useState<NoteId | null>(null);
  const [focused, setFocused] = useState<NoteId | null>(null);
  const [selected, setSelected] = useState<NoteId | null>(null);
  const active = hovered ?? focused ?? selected;
  const connected = new Set(links.flatMap(({ from, to }) =>
    from === active ? [to] : to === active ? [from] : [],
  ));

  function toggle(note: NoteId) {
    setSelected((current) => current === note ? null : note);
  }

  return (
    <svg
      viewBox="0 0 300 72"
      className="mx-auto block h-auto max-h-[4.5rem] w-full"
      role="group"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
    >
      <title id={`${id}-title`}>Backlink graph preview</title>
      <desc id={`${id}-description`}>Arrows point from the note containing a wiki link to its target. Highlight a note to see incoming backlinks and outgoing links.</desc>
      <defs>
        <marker id={`${id}-arrow`} viewBox="0 0 6 6" refX="6" refY="3" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0L6 3L0 6Z" className="fill-muted-foreground" />
        </marker>
        <marker id={`${id}-active-arrow`} viewBox="0 0 6 6" refX="6" refY="3" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0L6 3L0 6Z" className="fill-accent-text" />
        </marker>
      </defs>
      <g aria-hidden="true" fill="none">
        {links.map(({ from, to, path }) => {
          const highlighted = active === from || active === to;
          return (
            <path
              key={path}
              d={path}
              markerEnd={`url(#${id}-${highlighted ? "active-arrow" : "arrow"})`}
              className={`transition-opacity duration-150 motion-reduce:transition-none ${highlighted ? "stroke-accent-text" : "stroke-muted-foreground"} ${active && !highlighted ? "opacity-25" : ""}`}
            />
          );
        })}
      </g>
      {notes.map(({ id: note, title, x, y }) => {
        const highlighted = note === active || connected.has(note);
        const incoming = links.filter(({ to }) => to === note).length;
        const outgoing = links.filter(({ from }) => from === note).length;
        return (
          <g
            key={note}
            role="button"
            tabIndex={0}
            aria-label={`${title}, ${incoming} incoming and ${outgoing} outgoing links`}
            aria-pressed={selected === note}
            onPointerEnter={(event) => { if (event.pointerType !== "touch") setHovered(note); }}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setFocused(note)}
            onBlur={() => setFocused(null)}
            onClick={() => toggle(note)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggle(note);
              }
              if (event.key === "Escape") {
                setSelected(null);
                setFocused(null);
              }
            }}
            className={`group cursor-pointer transition-opacity duration-150 motion-reduce:transition-none ${active && !highlighted ? "opacity-35" : ""}`}
          >
            <rect
              x={x}
              y={y}
              width="94"
              height="24"
              className={`group-focus-visible:stroke-2 group-focus-visible:stroke-accent-text ${highlighted ? "fill-surface stroke-accent-text" : "fill-surface stroke-border-strong"}`}
            />
            <text x={x + 47} y={y + 12} textAnchor="middle" dominantBaseline="central" className="pointer-events-none fill-foreground font-mono text-[10px]">
              {title}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
