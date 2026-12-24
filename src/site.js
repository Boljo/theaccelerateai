const env =
  typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : process.env;

export const SITE = {
  name: 'The Accelerate AI Project',
  description: 'Essays and arguments for open artificial intelligence.',
  githubRepo: env.PUBLIC_GITHUB_REPO || 'Boljo/theaccelerateai',
  githubBranch: env.PUBLIC_GITHUB_BRANCH || 'main',
};

/**
 * @param {string} path
 * @param {string} [baseOverride]
 * @returns {string}
 */
export function withBase(path, baseOverride) {
  const base = baseOverride ?? (env.BASE_URL || env.BASE_PATH || '/');
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (cleanPath === '/') {
    return cleanBase ? `${cleanBase}/` : '/';
  }
  return `${cleanBase}${cleanPath}`;
}

/**
 * @param {string} repoRelativePath
 * @returns {string}
 */
export function githubEditUrl(repoRelativePath) {
  const clean = repoRelativePath.replace(/^\/+/, '');
  return `https://github.com/${SITE.githubRepo}/edit/${SITE.githubBranch}/${clean}`;
}

/** @returns {string} */
export function githubNewEssayUrl() {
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

/** @returns {string} */
export function githubRepoUrl() {
  return `https://github.com/${SITE.githubRepo}`;
}

/** @returns {string} */
export function githubPullsUrl() {
  return `https://github.com/${SITE.githubRepo}/pulls`;
}

/**
 * @param {string} isoDate
 * @returns {string}
 */
export function formatMonthYear(isoDate) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

/**
 * @param {string} compiledHtml
 * @returns {{ thesisHtml: string, axioms: string[] }}
 */
export function parseHomeMarkdown(compiledHtml) {
  const matches = Array.from(compiledHtml.matchAll(/<p>([\s\S]*?)<\/p>/g)).map((m) =>
    m[1].trim()
  );
  return {
    thesisHtml: matches[0] || '',
    axioms: matches.slice(1),
  };
}

/**
 * @param {string} compiledHtml
 * @returns {{
 *   introHtml: string,
 *   sections: Array<{ num: string, id: string, title: string, bodyHtml: string, ruleHtml?: string }>,
 *   codaHtml: string
 * }}
 */
export function parseSplitMarkdown(compiledHtml) {
  let workingHtml = compiledHtml;
  let codaHtml = '';

  const hrParts = workingHtml.split(/<hr\s*\/?>/i);
  if (hrParts.length > 1) {
    codaHtml = hrParts.pop().trim();
    workingHtml = hrParts.join('<hr />');
  }

  const h2Regex = /<h2(?:\s+id="([^"]*)")?[^>]*>([\s\S]*?)<\/h2>/gi;
  const headings = [];

  let match;
  while ((match = h2Regex.exec(workingHtml)) !== null) {
    headings.push({
      fullMatch: match[0],
      index: match.index,
      id: match[1] || '',
      rawTitle: match[2].replace(/<[^>]+>/g, '').trim(),
    });
  }

  if (headings.length === 0) {
    return { introHtml: workingHtml.trim(), sections: [], codaHtml };
  }

  const introHtml = workingHtml.slice(0, headings[0].index).trim();
  const sections = headings.map((h, idx) => {
    const start = h.index + h.fullMatch.length;
    const end = idx + 1 < headings.length ? headings[idx + 1].index : workingHtml.length;
    let chunk = workingHtml.slice(start, end).trim();
    let ruleHtml;

    const bqMatch = chunk.match(/<blockquote>([\s\S]*?)<\/blockquote>/i);
    if (bqMatch) {
      ruleHtml = bqMatch[1]
        .replace(/<\/?p>/gi, '')
        .trim()
        .replace(/^<strong>(?:Rule|Implication):<\/strong>\s*/i, '')
        .trim();
      chunk = chunk.replace(bqMatch[0], '').trim();
    }

    const num = String(idx + 1).padStart(2, '0');
    const cleanTitle = h.rawTitle.replace(/^\d+\.\s*/, '').trim();
    const slug =
      h.id ||
      cleanTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    return {
      num,
      id: slug,
      title: cleanTitle,
      bodyHtml: chunk,
      ruleHtml,
    };
  });

  return { introHtml, sections, codaHtml };
}
