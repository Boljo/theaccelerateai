export const SITE = {
  name: 'The Accelerate AI Project',
  description: 'Essays and arguments for open artificial intelligence.',
  githubRepo: import.meta.env.PUBLIC_GITHUB_REPO || 'Boljo/theaccelerateai',
  githubBranch: import.meta.env.PUBLIC_GITHUB_BRANCH || 'main',
};

export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cleanPath === '/') {
    return cleanBase ? `${cleanBase}/` : '/';
  }
  return `${cleanBase}${cleanPath}`;
}

export function githubEditUrl(repoRelativePath: string): string {
  const clean = repoRelativePath.replace(/^\/+/, '');
  return `https://github.com/${SITE.githubRepo}/edit/${SITE.githubBranch}/${clean}`;
}

export function githubNewEssayUrl(): string {
  const template = [
    '---',
    'title: ""',
    'subtitle: ""',
    'author: ""',
    `date: "${new Date().toISOString().slice(0, 10)}"`,
    '---',
    '',
    '',
  ].join('\n');
  const params = new URLSearchParams({
    filename: 'content/journal/essay-title.md',
    value: template,
  });
  return `https://github.com/${SITE.githubRepo}/new/${SITE.githubBranch}?${params.toString()}`;
}

export function githubRepoUrl(): string {
  return `https://github.com/${SITE.githubRepo}`;
}

export function githubPullsUrl(): string {
  return `https://github.com/${SITE.githubRepo}/pulls`;
}

export function formatMonthYear(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
