import Link from 'next/link';
import { Downloads } from './downloads';
import { ThemeToggle } from './theme-toggle';

const repositoryUrl = 'https://github.com/codezenashish/Kanso';

export function SiteDetails() {
  return (
    <>
      <section
        id="data-and-backups"
        aria-labelledby="data-heading"
        className="site-container border-t border-border-strong pt-4"
      >
        <p className="site-label text-muted-foreground">Data &amp; backups</p>
        <div className="site-grid mt-6 gap-y-6">
          <div className="col-span-4 md:col-span-3 lg:col-span-6">
            <h2 id="data-heading" className="site-heading">
              Your notes stay with you.
            </h2>
            <p className="site-copy mt-4 max-w-[46ch]">
              Kanso stores your workspace in SQLite and keeps managed attachments alongside it in
              your operating system’s local app-data folder.
            </p>
            <p className="site-copy mt-3 max-w-[46ch]">
              Use Files &amp; Attachments in Settings to back up notes, attachments, and version
              history. Export Markdown when you want readable copies of individual notes.
            </p>
            <Link
              className="site-link mt-4 inline-block text-sm font-medium text-accent-text"
              href="/docs/user-guide/local-storage-and-privacy#back-up-and-restore"
            >
              Read the backup documentation
            </Link>
          </div>
          <div className="col-span-4 self-start border border-border bg-surface md:col-span-3 lg:col-span-5 lg:col-start-8">
            <p className="site-label border-b border-border px-4 py-3 text-muted-foreground">
              Local app data
            </p>
            <dl className="divide-y divide-border">
              <div className="px-4 py-4">
                <dt className="font-mono text-sm">com.ashish.kanso / kanso.db</dt>
                <dd className="site-copy mt-1">Notes, workspace structure, and version history</dd>
              </div>
              <div className="px-4 py-4">
                <dt className="font-mono text-sm">Managed attachments</dt>
                <dd className="site-copy mt-1">Files attached to your notes</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <Downloads />
    </>
  );
}

const footerNavigation = [
  {
    title: 'Product',
    links: [
      { label: 'Features', href: '#features' },
      { label: 'Comparison', href: '#comparison-title' },
      { label: 'Download', href: '#install' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Documentation', href: '/docs' },
      { label: 'Install guide', href: '/docs/getting-started/download' },
      { label: 'Data & backups', href: '#data-and-backups' },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'GitHub', href: repositoryUrl },
      { label: 'Contributors', href: '#maintainers-title' },
      { label: 'MIT license', href: `${repositoryUrl}/blob/main/LICENSE` },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="site-container pb-3 pt-6 sm:pt-8">
        <div className="site-grid gap-y-5">
          <div className="col-span-4 md:col-span-2 lg:col-span-5">
            <Link
              href="/"
              className="site-link inline-flex items-center gap-2 font-semibold tracking-tight"
            >
              <span
                aria-hidden="true"
                className="size-6 shrink-0 bg-[url('/favicon.ico')] bg-contain bg-center bg-no-repeat"
              />
              Kanso Notes
            </Link>
            <p className="mt-2 text-sm text-muted-foreground">A local-first Markdown workspace.</p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="col-span-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 md:col-span-4 lg:col-span-7"
          >
            {footerNavigation.map(({ title, links }) => (
              <div key={title} className="min-w-0 border-l border-border pl-3 sm:pl-4">
                <p className="site-label text-muted-foreground">{title}</p>
                <ul className="mt-2 grid gap-1 text-sm">
                  {links.map(({ label, href }) => (
                    <li key={href}>
                      <Link href={href} className="site-link inline-block py-0.5">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-border py-3 text-xs text-muted-foreground">
          <p className="font-mono">© 2026 Kanso contributors</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-6">
            <ThemeToggle />
            <a
              href="#top"
              className="site-link inline-flex items-center gap-1.5 py-1 font-medium text-foreground"
            >
              Back to top{' '}
              <span aria-hidden="true" className="text-accent-text">
                ↑
              </span>
            </a>
          </div>
        </div>

        <div aria-hidden="true" className="relative isolate border-y border-border-strong">
          <div className="pointer-events-none absolute inset-0 -z-10 grid grid-cols-4 divide-x divide-border border-x border-border sm:grid-cols-6">
            {Array.from({ length: 6 }, (_, index) => (
              <span key={index} className={index >= 4 ? 'hidden sm:block' : undefined} />
            ))}
          </div>
          <div className="flex items-baseline gap-[0.055em] py-1 text-[clamp(3.5rem,20vw,18rem)] leading-[0.83] font-bold tracking-[-0.085em]">
            KANSO
            <span className="inline-block size-[0.115em] bg-accent" />
          </div>
        </div>
      </div>
    </footer>
  );
}
