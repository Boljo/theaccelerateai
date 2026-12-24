import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { decodeHtmlEntities } from '../src/lib/markdown.js';
import { normalizeBasePath } from '../src/lib/site.js';

const ROOT = process.cwd();
const FRONTMATTER_PREFIX_RE = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n/;
const HTML_TAG_RE = /<[a-z][a-z0-9:-]*(?:\s+(?:"[^"]*"|'[^']*'|[^>"'])*)?>/gi;
const DANGEROUS_TAG_RE = new RegExp(
  '<(?:script|iframe|object|embed|form|input|button|select|textarea|meta|' +
    'base|link|style|svg|math|audio|video|source|template|marquee)\\b',
  'i'
);
const URL_ATTR_RE = new RegExp(
  '\\s(?:href|src|srcset|action|formaction|xlink:href)\\s*=\\s*' +
    '(?:"(?<double>[^"]*)"|\'(?<single>[^\']*)\'|(?<bare>[^\\s>]+))',
  'gi'
);

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '.DS_Store') return [];
    const full = path.join(dir, entry.name);
    assert.equal(entry.isSymbolicLink(), false, `Symlink not allowed: ${path.relative(ROOT, full)}`);
    return entry.isDirectory() ? walkFiles(full) : [full];
  });
}

function normalizeUri(rawUri) {
  return decodeHtmlEntities(rawUri)
    .replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/[\x00-\x20]+/g, '');
}

function hasDistTarget(distDir, htmlFile, rawUrl, basePath) {
  let target = path.resolve(path.dirname(htmlFile), rawUrl);
  if (rawUrl.startsWith('/')) {
    const rel = (basePath ? rawUrl.slice(basePath.length) : rawUrl).replace(/^\/+/, '');
    target = path.resolve(distDir, rel);
  }
  return [target, path.join(target, 'index.html')].some(
    (file) => file.startsWith(distDir + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
  );
}

test('security: compiled Markdown has no unsafe HTML or URIs', async () => {
  const mdFiles = walkFiles(path.join(ROOT, 'content')).filter((file) => file.endsWith('.md'));
  assert.ok(mdFiles.length >= 5, 'Expected core pages and Journal Markdown files in content/');

  const markdown = await createMarkdownProcessor();
  for (const file of mdFiles) {
    const rel = path.relative(ROOT, file);
    const body = fs.readFileSync(file, 'utf8').replace(FRONTMATTER_PREFIX_RE, '');
    const { code: html } = await markdown.render(body);

    assert.doesNotMatch(html, DANGEROUS_TAG_RE, `${rel}: contains forbidden HTML tag`);
    for (const [tag] of html.matchAll(HTML_TAG_RE)) {
      assert.doesNotMatch(tag, /\s(?:on[a-z]+|srcdoc)\s*=/i, `${rel}: forbidden attribute in ${tag}`);
      for (const { groups } of tag.matchAll(URL_ATTR_RE)) {
        const rawUri = groups.double ?? groups.single ?? groups.bare ?? '';
        const uri = normalizeUri(rawUri);
        assert.doesNotMatch(uri, /^(?:javascript|vbscript|data|file):/i, `${rel}: unsafe URI "${rawUri}"`);
        assert.equal(uri.startsWith('//'), false, `${rel}: protocol-relative URI "${rawUri}"`);
      }
    }
  }
});

test('security: repository contains no leaked credentials', () => {
  const dirs = ['content', 'src', 'tests', '.github'];
  const rootFiles = ['README.md', 'CONTRIBUTING.md', 'package.json', 'astro.config.mjs', 'tailwind.config.mjs'];
  const files = [
    ...dirs.flatMap((dir) => walkFiles(path.join(ROOT, dir))),
    ...rootFiles.map((file) => path.join(ROOT, file)).filter((file) => fs.existsSync(file)),
  ];
  const patterns = [
    /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
    /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
    /\bAKIA[0-9A-Z]{16}\b/,
    /\bsk-(?:proj|ant)-[A-Za-z0-9_-]{20,}\b/,
    /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/,
  ];

  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const pattern of patterns) {
      assert.doesNotMatch(text, pattern, `${path.relative(ROOT, file)} matched ${pattern}`);
    }
  }
});

test('security: GitHub workflows enforce least privilege', () => {
  const workflows = walkFiles(path.join(ROOT, '.github/workflows')).filter((file) => /\.ya?ml$/i.test(file));
  assert.ok(workflows.length >= 2, 'Expected CI and CD workflows');
  const untrustedExprRe =
    /\$\{\{\s*github\.(?:head_ref|event\.(?:pull_request|issue|comment|review|discussion|commits|head_commit)\.)/;

  for (const workflow of workflows) {
    const rel = path.relative(ROOT, workflow);
    const text = fs.readFileSync(workflow, 'utf8');
    assert.match(text, /^permissions:\s*\n/m, `${rel}: missing top-level permissions block`);
    assert.doesNotMatch(text, /pull_request_target/, `${rel}: must not use pull_request_target`);
    assert.doesNotMatch(text, untrustedExprRe, `${rel}: must not interpolate untrusted event metadata`);
  }

  const ciText = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8');
  assert.match(ciText, /contents:\s*read/, 'ci.yml must restrict permissions to contents: read');
  assert.doesNotMatch(ciText, /:\s*write\b/, 'ci.yml must not grant write permissions');
});

test('security: built HTML routes, scripts, and internal links', (t) => {
  const distDir = path.resolve(ROOT, 'dist');
  if (!fs.existsSync(distDir)) return t.skip('dist/ not built yet');

  const basePath = normalizeBasePath(process.env.BASE_PATH);
  const journalFiles = fs.readdirSync(path.join(ROOT, 'content/journal')).filter((f) => f.endsWith('.md'));
  const routes = [
    'index.html',
    '404.html',
    'manifesto/index.html',
    'principles/index.html',
    'journal/index.html',
    'about/index.html',
    ...journalFiles.map((file) => `journal/${file.replace(/\.md$/, '')}/index.html`),
  ];
  for (const route of routes) {
    assert.equal(fs.existsSync(path.join(distDir, route)), true, `Missing built page: dist/${route}`);
  }

  for (const htmlFile of walkFiles(distDir).filter((file) => file.endsWith('.html'))) {
    const rel = path.relative(distDir, htmlFile);
    const html = fs.readFileSync(htmlFile, 'utf8');
    assert.doesNotMatch(html, /<(?:iframe|object|embed|form|base)\b/i, `dist/${rel}: forbidden embed tag`);

    const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    assert.ok(mainMatch, `dist/${rel}: missing <main> element`);
    assert.ok(mainMatch[1].trim().length > 20, `dist/${rel}: <main> must not be empty`);
    assert.doesNotMatch(mainMatch[1], /<script\b/i, `dist/${rel}: unexpected <script> inside <main>`);

    for (const [full, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      assert.equal(body.trim(), '', `dist/${rel}: inline <script> not allowed`);
      assert.ok(attrs.includes(`src="${basePath}/_astro/`), `dist/${rel}: unexpected ${full}`);
    }
    for (const [anchor] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
      assert.match(anchor, /rel="[^"]*noopener[^"]*"/i, `dist/${rel}: target="_blank" missing rel="noopener"`);
    }

    for (const [tag] of html.matchAll(HTML_TAG_RE)) {
      for (const [, rawUrl] of tag.matchAll(/\b(?:href|src)="([^"#?]+)(?:[?#][^"]*)?"/gi)) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(rawUrl)) continue;
        assert.equal(rawUrl.startsWith('//'), false, `dist/${rel}: protocol-relative URL "${rawUrl}"`);
        if (rawUrl.startsWith('/') && basePath) {
          const hasBase = rawUrl === basePath || rawUrl.startsWith(`${basePath}/`);
          assert.ok(hasBase, `dist/${rel}: "${rawUrl}" missing BASE_PATH "${basePath}"`);
        }
        assert.ok(hasDistTarget(distDir, htmlFile, rawUrl, basePath), `dist/${rel}: broken link "${rawUrl}"`);
      }
    }
  }
});
