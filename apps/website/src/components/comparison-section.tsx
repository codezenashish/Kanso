import Link from "next/link";

type Source = readonly [label: string, url: string];

const products = [
  {
    name: "Kanso",
    sources: [
      ["Project and MIT license", "https://github.com/codezenashish/Kanso"],
      ["Editor and storage guides", "/docs"],
    ],
  },
  {
    name: "Obsidian",
    sources: [
      ["Pricing and accounts", "https://obsidian.md/pricing"],
      ["License", "https://obsidian.md/terms"],
      ["Local storage", "https://obsidian.md/help/data-storage"],
      ["Editing modes", "https://obsidian.md/help/edit-and-read"],
    ],
  },
  {
    name: "Notion",
    sources: [
      ["Pricing", "https://www.notion.com/en-us/pricing"],
      ["Terms", "https://www.notion.com/terms"],
      ["Offline access", "https://www.notion.com/help/use-pages-offline"],
      ["Markdown shortcuts", "https://www.notion.com/help/keyboard-shortcuts"],
    ],
  },
  {
    name: "Typora",
    sources: [
      ["Pricing", "https://typora.io/store"],
      ["License", "https://support.typora.io/License-Agreement/"],
      ["Activation", "https://support.typora.io/activation/"],
      ["Editor and files", "https://support.typora.io/Quick-Start/"],
    ],
  },
] as const satisfies ReadonlyArray<{ name: string; sources: ReadonlyArray<Source> }>;

type ComparisonRow = {
  feature: string;
  technical?: boolean;
  values: readonly [string, string, string, string];
};

const rows: ComparisonRow[] = [
  { feature: "Pricing", technical: true, values: ["Free", "Free; paid add-ons", "Free and paid plans", "$14.99 once, before tax"] },
  { feature: "Open Source", technical: true, values: ["MIT", "Proprietary", "Proprietary", "Proprietary"] },
  { feature: "Local Storage", technical: true, values: ["SQLite", "Markdown files", "Cloud with offline copies", "Markdown files"] },
  { feature: "Offline Support", values: ["Yes", "Yes", "Downloaded pages", "After activation"] },
  { feature: "Account Required", values: ["No", "No for local use", "Yes", "No; license activation"] },
  { feature: "Markdown Editing", values: ["Source and visual", "Source and Live Preview", "Block editor with shortcuts", "Inline and source"] },
];

export function ComparisonSection() {
  return (
    <section aria-labelledby="comparison-title" className="site-container pb-8 sm:pb-12">
      <header className="border-t border-border-strong pt-4">
        <h2 id="comparison-title" className="site-heading">How Kanso compares.</h2>
      </header>
      <p id="comparison-scroll" className="mt-3 text-xs text-muted-foreground md:hidden">
        Scroll horizontally to see all products.
      </p>
      <div
        className="mt-2 overflow-x-auto focus-visible:outline-2 focus-visible:outline-accent-text md:mt-4"
        role="region"
        aria-labelledby="comparison-title"
        aria-describedby="comparison-scroll"
        tabIndex={0}
      >
        <table className="w-full min-w-[39rem] border-separate border-spacing-0 text-left text-sm leading-snug">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 w-28 min-w-28 border-b border-border-strong bg-background py-2 pr-2 font-mono font-medium sm:w-36">Feature</th>
              {products.map(({ name, sources }, index) => (
                <th key={name} scope="col" className={`min-w-28 border-b border-border-strong px-3 py-2 font-mono font-medium ${index === 0 ? "bg-surface-muted" : ""}`}>
                  <a href={sources[0][1]} className="site-link">{name}</a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ feature, technical, values }) => (
              <tr key={feature}>
                <th scope="row" className="sticky left-0 z-10 border-b border-border bg-background py-2 pr-2 align-top font-medium">{feature}</th>
                {values.map((value, index) => (
                  <td key={products[index].name} className={`border-b border-border px-3 py-2 align-top ${index === 0 ? "bg-surface-muted" : "text-muted-foreground"} ${technical ? "font-mono text-xs" : ""}`}>
                    {value}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <details className="mt-2 text-xs">
        <summary className="site-link w-fit cursor-pointer py-2 text-muted-foreground">Sources and update date</summary>
        <p className="text-muted-foreground">Last updated <time dateTime="2026-12-12">December 12, 2026</time></p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {products.map(({ name, sources }) => (
            <div key={name}>
              <h3 className="site-label">{name}</h3>
              <ul className="mt-1 space-y-1">
                {sources.map(([label, href]) => (
                  <li key={href}>
                    {href.startsWith("/") ? (
                      <Link href={href} className="site-link text-accent-text">{label}</Link>
                    ) : (
                      <a href={href} className="site-link text-accent-text">{label}</a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
