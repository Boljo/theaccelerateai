import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function walkFiles(dir, predicate = () => true) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, predicate));
    } else if (predicate(full)) {
      results.push(full);
    }
  }
  return results;
}

test('security: Markdown content contains no XSS tags, inline event handlers, or dangerous URI schemes', () => {
  const mdFiles = walkFiles(path.join(ROOT, 'content'), (f) => f.endsWith('.md'));
  assert.ok(mdFiles.length >= 10, 'Expected all core and journal Markdown files');

  const forbiddenPatterns = [
    { regex: /<(?:script|iframe|object|embed|form|meta|base|link|style)\b/i, label: 'dangerous HTML tag' },
    { regex: /\bon[a-z]+\s*=/i, label: 'inline DOM event handler' },
    { regex: /(?:javascript|vbscript|file):/i, label: 'executable or local URI scheme' },
    { regex: /data:\s*text\/html/i, label: 'data:text/html payload' },
  ];

  for (const file of mdFiles) {
    const rel = path.relative(ROOT, file);
    const text = fs.readFileSync(file, 'utf8');
    for (const { regex, label } of forbiddenPatterns) {
      assert.equal(regex.test(text), false, `${rel} contains forbidden ${label}`);
    }
  }
});

test('security: repository contains no leaked tokens, API keys, or private keys', () => {
  const scanDirs = ['content', 'src', 'tests', '.github'];
  const files = [
    ...scanDirs.flatMap((d) => walkFiles(path.join(ROOT, d))),
    path.join(ROOT, 'README.md'),
    path.join(ROOT, 'CONTRIBUTING.md'),
    path.join(ROOT, 'package.json'),
    path.join(ROOT, 'astro.config.mjs'),
  ].filter((f) => fs.existsSync(f));

  const secretPatterns = [
    /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
    /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  ];

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const text = fs.readFileSync(file, 'utf8');
    for (const pattern of secretPatterns) {
      assert.equal(pattern.test(text), false, `${rel} matched secret/credential pattern ${pattern}`);
    }
  }
});

test('security: GitHub Actions workflows enforce explicit least-privilege permissions and avoid script injection', () => {
  const workflows = walkFiles(path.join(ROOT, '.github/workflows'), (f) => f.endsWith('.yml'));
  assert.ok(workflows.length >= 2, 'Expected CI and CD workflows');

  for (const wf of workflows) {
    const rel = path.relative(ROOT, wf);
    const text = fs.readFileSync(wf, 'utf8');

    assert.match(text, /^permissions:\s*\n/m, `${rel}: must declare explicit top-level permissions`);
    assert.equal(
      /pull_request_target/.test(text),
      false,
      `${rel}: must not use dangerous pull_request_target trigger`
    );
    assert.equal(
      /\$\{\{\s*github\.event\.(?:pull_request|issue|comment|head_commit)\./.test(text),
      false,
      `${rel}: must not interpolate untrusted PR/commit metadata into workflow steps`
    );
  }

  const ciText = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ciText, /contents:\s*read/, 'ci.yml must restrict permissions to contents: read');
  assert.equal(/write/.test(ciText), false, 'ci.yml must not request write permissions on PRs');
});

test('security & integrity: built static HTML in dist/ has valid routes, safe external links, no main scripts, and no broken internal hrefs', (t) => {
  const distDir = path.join(ROOT, 'dist');
  if (!fs.existsSync(distDir)) {
    t.skip('dist/ not built yet');
    return;
  }

  const requiredRoutes = [
    'index.html',
    'manifesto/index.html',
    'principles/index.html',
    'journal/index.html',
    'about/index.html',
  ];

  const journalSlugs = fs
    .readdirSync(path.join(ROOT, 'content/journal'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => `journal/${f.replace(/\.md$/, '')}/index.html`);

  for (const route of [...requiredRoutes, ...journalSlugs]) {
    assert.equal(
      fs.existsSync(path.join(distDir, route)),
      true,
      `Missing expected built page: dist/${route}`
    );
  }

  const htmlFiles = walkFiles(distDir, (f) => f.endsWith('.html'));
  for (const htmlFile of htmlFiles) {
    const rel = path.relative(distDir, htmlFile);
    const html = fs.readFileSync(htmlFile, 'utf8');

    const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    assert.ok(mainMatch && mainMatch[1].trim().length > 20, `dist/${rel}: <main> must be non-empty`);
    assert.equal(
      /<script\b/i.test(mainMatch[1]),
      false,
      `dist/${rel}: unexpected <script> inside <main> content`
    );

    const blankAnchors = html.match(/<a\b[^>]*target="_blank"[^>]*>/gi) || [];
    for (const anchorTag of blankAnchors) {
      assert.match(
        anchorTag,
        /rel="[^"]*noopener[^"]*"/i,
        `dist/${rel}: external target="_blank" link missing rel="noopener": ${anchorTag}`
      );
    }

    const hrefMatches = html.matchAll(/\bhref="(\/[^"#?]*)"/g);
    for (const [, rawHref] of hrefMatches) {
      const stripped = rawHref.replace(/^\/theaccelerateai(?=\/|$)/, '') || '/';
      const cleanRel = stripped.replace(/^\/+/, '');
      const candidates =
        cleanRel === ''
          ? [path.join(distDir, 'index.html')]
          : [path.join(distDir, cleanRel), path.join(distDir, cleanRel, 'index.html')];

      assert.ok(
        candidates.some((c) => fs.existsSync(c)),
        `dist/${rel}: broken internal link href="${rawHref}"`
      );
    }
  }
});
