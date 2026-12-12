"use client";

import { Geist } from "next/font/google";
import { useState } from "react";
import { PreviewIcon, type PreviewIconName } from "./kanso-preview-icons";
import styles from "./kanso-window-preview.module.css";

const geist = Geist({ subsets: ["latin"] });

const sections = [
  ["Home", "House"],
  ["Notes", "FileText"],
  ["Starred", "Star"],
  ["Templates", "FileText"],
  ["Tags", "Tag"],
  ["Archive", "Archive"],
  ["Trash", "Delete02"],
] as const satisfies ReadonlyArray<readonly [string, PreviewIconName]>;

const notes = {
  "Welcome.md": [
    "# Welcome to Kanso",
    "",
    "A quiet workspace for notes, ideas, and technical writing.",
    "",
    "## Start here",
    "",
    "- Capture an idea in Markdown.",
    "- Connect it to [[Reference]].",
    "- Pick it up later in [[Draft]].",
    "",
    "> Your workspace lives on this device.",
  ],
  "Reference.md": [
    "# Reference",
    "",
    "Keep details close to the notes that need them.",
    "",
    "## Markdown essentials",
    "",
    "- Use headings to give a note structure.",
    "- Wrap code in backticks.",
    "- Use [[Welcome]] to link back to your starting point.",
  ],
  "Draft.md": [
    "# Draft",
    "",
    "Collect a few sentences before deciding where they belong.",
    "",
    "## Next steps",
    "",
    "- Outline the main idea.",
    "- Gather related notes in [[Reference]].",
  ],
};

type NoteName = keyof typeof notes;
type Theme = "light" | "system" | "dark";

const themes = [
  ["light", "Sun", "Light"],
  ["system", "Monitor", "System"],
  ["dark", "Moon", "Dark"],
] as const;

const toolbar = ["Undo02", "Redo02", "TextBold", "TextItalic", "Code", "LeftToRightListBullet"] as const;
const rootNotes = ["Welcome.md", "Reference.md"] as const;

export function KansoWindowPreview() {
  const [theme, setTheme] = useState<Theme>("light");
  const [activeNote, setActiveNote] = useState<NoteName>("Welcome.md");
  const [openNotes, setOpenNotes] = useState<NoteName[]>(["Welcome.md", "Reference.md"]);
  const [folderOpen, setFolderOpen] = useState(true);
  const lines = notes[activeNote];

  function openNote(note: NoteName) {
    setActiveNote(note);
    setOpenNotes((previous) => previous.includes(note) ? previous : [...previous, note]);
  }

  function noteItem(note: NoteName) {
    return (
      <button key={note} type="button" className={styles.treeItem} aria-current={activeNote === note ? "true" : undefined} onClick={() => openNote(note)}>
        <PreviewIcon name="FileText" />
        <span>{note}</span>
      </button>
    );
  }

  return (
    <figure aria-label="Kanso desktop workspace preview">
      <div data-preview-theme={theme} className={`${styles.window} ${geist.className}`}>
        <div className={styles.titleBar}>
          <span aria-hidden="true" className={styles.appMark}>k</span>
          <span>Kanso</span>
          <span className={styles.windowControls} aria-hidden="true">
            <PreviewIcon name="MinusSign" />
            <PreviewIcon name="Stop" />
            <PreviewIcon name="Cancel01" />
          </span>
        </div>

        <div className={styles.workspace}>
          <aside className={styles.sidebar} aria-label="Workspace explorer">
            <div className={styles.search} aria-hidden="true">
              <PreviewIcon name="Search" /> <span>Search</span> <kbd>Ctrl K</kbd>
            </div>
            <ul className={styles.sections}>
              {sections.map(([label, icon]) => (
                <li key={label} data-active={label === "Notes"}>
                  <PreviewIcon name={icon} /> {label}
                </li>
              ))}
            </ul>

            <div className={styles.treeHeading}>
              Workspaces
              <span aria-hidden="true"><PreviewIcon name="FileAdd" /><PreviewIcon name="FolderAdd" /></span>
            </div>
            <div className={styles.tree}>
              {rootNotes.map(noteItem)}
              <button type="button" className={styles.treeItem} aria-expanded={folderOpen} onClick={() => setFolderOpen(!folderOpen)}>
                <span className={styles.disclosure}><PreviewIcon name="ArrowDown01" /></span>
                <PreviewIcon name={folderOpen ? "FolderOpen" : "Folder"} />
                <span>Projects</span>
              </button>
              {folderOpen && <div className={styles.nested}>{noteItem("Draft.md")}</div>}
            </div>

            <div className={styles.local}>
              <strong>Local workspace</strong>
              <span>Private · on this device</span>
            </div>
          </aside>

          <div className={styles.editor}>
            <div className={styles.tabs} role="group" aria-label="Open notes">
              {openNotes.map((note) => (
                <button key={note} type="button" aria-pressed={activeNote === note} onClick={() => openNote(note)}>
                  <PreviewIcon name="FileText" /> {note}
                </button>
              ))}
            </div>
            <div className={styles.toolbar}>
              <div aria-hidden="true">{toolbar.map((icon) => <PreviewIcon key={icon} name={icon} />)}</div>
              <span>Source</span>
            </div>
            <ol className={styles.source} aria-label={`${activeNote} Markdown source`}>
              {lines.map((line, index) => (
                <li key={index}>
                  <span aria-hidden="true">{index + 1}</span>
                  <code className={line.startsWith("#") ? styles.heading : undefined}>{line || "\u00a0"}</code>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div className={styles.status}>
          <span className={styles.saved}>Saved locally</span>
          <span className={styles.markdownLabel}>Markdown</span>
          <div className={styles.themes} role="group" aria-label="Preview appearance">
            {themes.map(([value, icon, label]) => (
              <button key={value} type="button" aria-label={label} title={label} aria-pressed={theme === value} onClick={() => setTheme(value)}>
                <PreviewIcon name={icon} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <figcaption className="site-label mt-3 text-muted-foreground">Kanso desktop / sample workspace · changes are temporary</figcaption>
    </figure>
  );
}
