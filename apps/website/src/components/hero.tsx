import { KansoWindowPreview } from "./kanso-window-preview";

const repositoryUrl = "https://github.com/codezenashish/Kanso";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="site-container pt-12 md:pt-16">
      <div className="site-label site-grid gap-y-2 border-t border-border-strong pt-3 text-muted-foreground">
        <span className="col-span-4 md:col-span-3 lg:col-span-8">Kanso Notes / Desktop workspace</span>
        <span className="col-span-4 md:col-span-3 md:text-right lg:col-span-4">Local-first Markdown</span>
      </div>

      <h1 id="hero-title" className="mt-8 text-[clamp(2.75rem,7.5vw,6rem)] leading-[0.98] font-bold tracking-[-0.065em] md:mt-12">
        Your thoughts.<br />
        Your <span className="text-accent-text">space.</span>
      </h1>

      <div className="site-grid mt-6 items-end gap-y-5 md:mt-8">
        <p className="site-copy col-span-4 max-w-[42ch] md:col-span-3 lg:col-span-7">
          A desktop workspace for notes and technical writing. Edit Markdown,
          link related ideas, and keep your workspace on your device.
        </p>
        <div className="col-span-4 flex flex-wrap gap-2 md:col-span-3 md:justify-end lg:col-span-5">
          <a href="#install" className="site-button site-button-primary">Download Kanso <span aria-hidden="true">↓</span></a>
          <a href={repositoryUrl} className="site-button">View source</a>
        </div>
      </div>

      <KansoWindowPreview />

      <ul className="mt-8 grid divide-y divide-border border-y border-border-strong sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {["Local-first", "Open source · MIT", "No account required"].map((value) => (
          <li key={value} className="site-label flex items-center gap-3 py-4 sm:px-4 lg:px-6">
            <span className="size-1.5 bg-accent" aria-hidden="true" />{value}
          </li>
        ))}
      </ul>
    </section>
  );
}
