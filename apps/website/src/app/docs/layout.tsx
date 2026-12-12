import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "../../components/nav";
import { ThemeToggle } from "../../components/theme-toggle";
import { DocSearch } from "../../components/docs/doc-search";
import { getSearchDocuments } from "../../lib/docs";
import "./docs.css";

export const metadata: Metadata = {
  title: { default: "Documentation | Kanso Notes", template: "%s | Kanso Notes Docs" },
};

export default async function DocsLayout({ children }: LayoutProps<"/docs">) {
  const documents = await getSearchDocuments();

  return (
    <>
      <Nav documentation />
      <main className="site-container min-h-screen pb-16">
        <div className="grid items-center gap-3 border-b border-border-strong py-4 md:grid-cols-[1fr_minmax(0,24rem)_auto]">
          <Link href="/docs" className="site-label site-link w-fit">Kanso documentation</Link>
          <DocSearch documents={documents} />
          <ThemeToggle />
        </div>
        {children}
      </main>
    </>
  );
}
