const env = import.meta.env ?? process.env;

export const SITE = {
  name: 'The Accelerate AI Project',
  description: 'Essays and arguments for open artificial intelligence.',
  githubRepo: env.PUBLIC_GITHUB_REPO || 'Boljo/theaccelerateai',
  githubBranch: env.PUBLIC_GITHUB_BRANCH || 'main',
};

export const NAV_ITEMS = [
  { label: 'Manifesto', href: '/manifesto' },
  { label: 'Principles', href: '/principles' },
  { label: 'Journal', href: '/journal' },
  { label: 'About', href: '/about' },
];

const EXTERNAL_SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;

const MONTH_YEAR = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

function stripTrailingSlash(path) {
  return path.replace(/\/+$/, '') || '/';
}

export function normalizeBasePath(base = '') {
  const clean = base.trim().replace(/\/+/g, '/').replace(/^\/|\/$/g, '');
  return clean ? `/${clean}` : '';
}

export function withBase(path = '/', base = env.BASE_URL || env.BASE_PATH) {
  const raw = path.trim();
  if (raw.startsWith('#') || raw.startsWith('?') || EXTERNAL_SCHEME_RE.test(raw)) {
    return raw;
  }
  const prefix = normalizeBasePath(base);
  const cleanPath = raw.replace(/\/+/g, '/').replace(/^\//, '');
  return `${prefix}/${cleanPath}`;
}

export function isActivePath(href, currentPathname = '/', base) {
  const current = stripTrailingSlash(currentPathname);
  const target = stripTrailingSlash(withBase(href, base));
  const root = stripTrailingSlash(withBase('/', base));
  if (target === root) return current === target;
  return current === target || current.startsWith(`${target}/`);
}

export function githubRepoUrl(subpath = '') {
  const clean = subpath.trim().replace(/^\/+/, '');
  return clean
    ? `https://github.com/${SITE.githubRepo}/${clean}`
    : `https://github.com/${SITE.githubRepo}`;
}

export function githubEditUrl(repoPath = '') {
  const clean = repoPath.trim().replace(/\/+/g, '/').replace(/^\.?\/|\/$/g, '');
  if (!clean) return githubRepoUrl();
  const mode = clean.endsWith('.md') ? 'edit' : 'tree';
  return githubRepoUrl(`${mode}/${SITE.githubBranch}/${clean}`);
}

export function githubNewEssayUrl(isoDate) {
  const today = isoDate || new Date().toISOString().slice(0, 10);
  const value = `---\ntitle: ""\nsubtitle: ""\nauthor: ""\ndate: "${today}"\n---\n\n`;
  const params = new URLSearchParams({
    filename: 'content/journal/essay-title.md',
    value,
  });
  return githubRepoUrl(`new/${SITE.githubBranch}?${params}`);
}

export function formatMonthYear(isoDate = '') {
  const ymd = isoDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;

  const date = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== ymd) {
    return ymd;
  }
  return MONTH_YEAR.format(date);
}

export function sortJournalEntries(entries) {
  return [...entries].sort(
    (a, b) => b.data.date.localeCompare(a.data.date) || a.id.localeCompare(b.id)
  );
}
