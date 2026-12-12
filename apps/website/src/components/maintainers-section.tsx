import { Suspense } from "react";

const repositoryUrl = "https://github.com/codezenashish/Kanso";
const contributorUrl = `${repositoryUrl}/graphs/contributors`;
const maintainer = {
  login: "codezenashish",
  avatar: "https://avatars.githubusercontent.com/u/198221768?v=4",
};
const automationAccounts = new Set(["dependabot", "renovate", "github-actions", "dependabot-preview"]);

type Contributor = { login: string; avatar?: string };

async function listContributors(): Promise<Contributor[] | null> {
  try {
    const response = await fetch("https://api.github.com/repos/codezenashish/Kanso/contributors?per_page=100", {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5_000),
    });

    if (!response.ok) return null;
    if (response.status === 204) return [];

    const accounts: unknown = await response.json();
    if (!Array.isArray(accounts)) return null;

    const contributors = new Map<string, Contributor>();
    for (const account of accounts) {
      if (typeof account !== "object" || account === null || account.type !== "User" ||
          typeof account.login !== "string" || !/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(account.login)) continue;

      const login = account.login.toLowerCase();
      if (login === maintainer.login || automationAccounts.has(login) || contributors.has(login)) continue;
      const avatar = typeof account.avatar_url === "string" &&
        /^https:\/\/avatars\.githubusercontent\.com\/u\/\d+(?:\?v=\d+)?$/.test(account.avatar_url)
        ? account.avatar_url : undefined;
      contributors.set(login, { login: account.login, avatar });
      if (contributors.size === 12) break;
    }

    return [...contributors.values()];
  } catch {
    return null;
  }
}

function Avatar({ login, avatar }: Contributor) {
  return (
    <span aria-hidden="true" className="relative grid size-10 shrink-0 place-items-center border border-border bg-surface-muted font-mono text-sm text-muted-foreground">
      {login.slice(0, 2).toUpperCase()}
      {avatar && (
        <span className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${avatar}")` }} />
      )}
    </span>
  );
}

async function ContributorAvatars() {
  const contributors = await listContributors();
  if (contributors === null) {
    return <p className="site-copy">The contributor list is temporarily unavailable.</p>;
  }
  if (!contributors.length) {
    return <p className="site-copy">GitHub lists no additional contributors yet.</p>;
  }

  return (
    <ul className="flex flex-wrap gap-2">
      {contributors.map((contributor) => (
        <li key={contributor.login}>
          <a
            href={`https://github.com/${contributor.login}`}
            aria-label={`@${contributor.login} on GitHub`}
            title={`@${contributor.login}`}
            className="inline-flex transition-opacity hover:opacity-75 motion-reduce:transition-none"
          >
            <Avatar {...contributor} />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function MaintainersSection() {
  return (
    <section aria-labelledby="maintainers-title" className="site-container pb-8 sm:pb-12">
      <h2 id="maintainers-title" className="border-t border-border-strong pt-4 text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
        Maintainers &amp; Contributors
      </h2>
      <div className="site-grid mt-4 gap-y-5">
        <div className="col-span-4 md:col-span-2 lg:col-span-4">
          <p className="site-label text-muted-foreground">Maintainer</p>
          <a href={`https://github.com/${maintainer.login}`} className="site-link mt-2 inline-flex items-center gap-3">
            <Avatar {...maintainer} />
            <span>
              <span className="block text-sm font-semibold">Ashish</span>
              <span className="block font-mono text-xs text-muted-foreground">@{maintainer.login}</span>
            </span>
          </a>
        </div>
        <div className="col-span-4 border-t border-border pt-4 md:col-span-4 md:border-t-0 md:border-l md:pt-0 md:pl-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <p className="site-label text-muted-foreground">Contributors</p>
            <a href={contributorUrl} className="site-link text-xs text-muted-foreground">View all on GitHub</a>
          </div>
          <div className="mt-2 min-h-10">
            <Suspense fallback={<p className="site-copy">Loading contributors…</p>}>
              <ContributorAvatars />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}
