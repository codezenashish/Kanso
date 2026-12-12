import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { docNavigation, docPages, getDocSections } from "../../../lib/docs";
import type { DocSection } from "../../../lib/docs-links";

type DocParams = { slug?: string[] };

export function generateStaticParams() {
  return docPages.map(({ path }) => ({ slug: path ? path.split("/") : [] }));
}

export async function generateMetadata({ params }: { params: Promise<DocParams> }): Promise<Metadata> {
  const { slug } = await params;
  const page = docPages.find(({ path }) => path === (slug ?? []).join("/"));
  return page ? { title: page.title, description: page.description } : {};
}

function Sidebar({ current }: { current: string }) {
  return (
    <nav aria-label="Documentation pages" className="space-y-5">
      {docNavigation.map(({ title, pages }) => (
        <section key={title}>
          <h2 className="site-label text-muted-foreground">{title}</h2>
          <ul className="mt-2 space-y-0.5 text-sm">
            {pages.map(({ title: label, href }) => (
              <li key={href}>
                <Link href={href} aria-current={href === current ? "page" : undefined} className="block border-l-2 border-transparent py-1.5 pl-2 hover:bg-surface-muted aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-accent-text">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}

function Contents({ sections }: { sections: DocSection[] }) {
  return (
    <nav aria-label="On this page">
      <ul className="space-y-2 text-sm leading-snug text-muted-foreground">
        {sections.map(({ id, title, depth }) => (
          <li key={id} className={depth === 3 ? "pl-3" : undefined}>
            <a href={`#${id}`} className="site-link">{title}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default async function DocPage({ params }: { params: Promise<DocParams> }) {
  const { slug } = await params;
  const index = docPages.findIndex(({ path }) => path === (slug ?? []).join("/"));
  const page = docPages[index];
  if (!page) notFound();

  const document = await page.load();
  const Content = document.default;
  const sections = getDocSections(document).filter(({ id }) => id);
  const previous = docPages[index - 1];
  const next = docPages[index + 1];

  return (
    <div className="site-grid gap-y-6 pt-6 lg:pt-8">
      <aside className="col-span-4 md:col-span-6 lg:col-span-3 lg:border-r lg:border-border lg:pr-4">
        <details className="border border-border bg-surface p-3 lg:hidden">
          <summary className="site-label cursor-pointer py-1">Browse documentation</summary>
          <div className="mt-4"><Sidebar current={page.href} /></div>
        </details>
        <div className="hidden lg:sticky lg:top-6 lg:block lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:p-1">
          <Sidebar current={page.href} />
        </div>
      </aside>

      <article className="col-span-4 min-w-0 md:col-span-6 lg:col-span-7">
        <header className="border-b border-border pb-6">
          <p className="site-label text-accent-text">{page.category}</p>
          <h1 className="site-heading mt-3">{page.title}</h1>
          <p className="site-copy mt-3">{page.description}</p>
        </header>

        {!!sections.length && (
          <details className="mt-4 border border-border bg-surface p-3 lg:hidden">
            <summary className="site-label cursor-pointer py-1">On this page</summary>
            <div className="mt-3"><Contents sections={sections} /></div>
          </details>
        )}

        <div className="docs-article pt-6"><Content /></div>

        <nav aria-label="Previous and next pages" className="mt-10 grid gap-3 border-t border-border-strong pt-4 sm:grid-cols-2">
          {previous && <PageLink label="Previous" page={previous} />}
          {next && <PageLink label="Next" page={next} />}
        </nav>
      </article>

      {!!sections.length && (
        <aside className="hidden min-w-0 lg:col-span-2 lg:block">
          <div className="sticky top-6 border-l border-border pl-4">
            <p className="site-label mb-3 text-muted-foreground">On this page</p>
            <Contents sections={sections} />
          </div>
        </aside>
      )}
    </div>
  );
}

function PageLink({ label, page }: { label: string; page: { title: string; href: string } }) {
  return (
    <Link href={page.href} className={`flex min-h-16 flex-col gap-1 border border-border px-3 py-2 hover:bg-surface-muted ${label === "Next" ? "sm:col-start-2 sm:text-right" : ""}`}>
      <span className="site-label text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold">{page.title}</span>
    </Link>
  );
}
