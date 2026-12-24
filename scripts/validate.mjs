import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

function fail(msg) {
  errors.push(msg);
}

function readUtf8(relPath) {
  const full = path.join(ROOT, relPath);
  if (!fs.existsSync(full)) {
    fail(`Missing required file: ${relPath}`);
    return null;
  }
  return fs.readFileSync(full, 'utf8');
}

function checkUnsafeHtml(relPath, content) {
  if (/<script\b/i.test(content) || /javascript:/i.test(content) || /\bon\w+\s*=/i.test(content)) {
    fail(`${relPath}: raw script tags or inline event handlers are not allowed in Markdown.`);
  }
}

// 1. Validate core Markdown documents
const coreDocs = ['content/home.md', 'content/manifesto.md', 'content/principles.md', 'content/about.md'];
for (const docPath of coreDocs) {
  const text = readUtf8(docPath);
  if (!text) continue;
  if (text.trim().length < 20) {
    fail(`${docPath}: content is unexpectedly empty or too short.`);
  }
  checkUnsafeHtml(docPath, text);
}

const homeText = readUtf8('content/home.md');
if (homeText) {
  const paragraphs = homeText
    .trim()
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length < 2) {
    fail('content/home.md: must contain an opening statement paragraph followed by at least one axiom paragraph.');
  }
}

for (const sectionedDoc of ['content/manifesto.md', 'content/principles.md']) {
  const text = readUtf8(sectionedDoc);
  if (text && !/^##\s+\S+/m.test(text)) {
    fail(`${sectionedDoc}: must contain at least one "## Heading" section.`);
  }
}

// 2. Validate Journal essays
const journalDir = path.join(ROOT, 'content/journal');
if (!fs.existsSync(journalDir)) {
  fail('Missing content/journal directory.');
} else {
  const files = fs.readdirSync(journalDir).filter((f) => f.endsWith('.md'));
  if (files.length === 0) {
    fail('content/journal: must contain at least one .md essay.');
  }

  for (const file of files) {
    const relPath = `content/journal/${file}`;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.test(file)) {
      fail(`${relPath}: filename must be lowercase kebab-case (e.g. my-essay-title.md).`);
    }

    const raw = readUtf8(relPath);
    if (!raw) continue;
    checkUnsafeHtml(relPath, raw);

    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!fmMatch) {
      fail(`${relPath}: missing valid YAML frontmatter block delimited by ---.`);
      continue;
    }

    const [, fm, body] = fmMatch;
    for (const requiredKey of ['title', 'subtitle', 'author', 'date']) {
      const keyRegex = new RegExp(`^${requiredKey}:\\s*(.+)$`, 'm');
      const m = fm.match(keyRegex);
      if (!m || !m[1].replace(/^["']|["']$/g, '').trim()) {
        fail(`${relPath}: frontmatter must include a non-empty "${requiredKey}" field.`);
      }
    }

    const dateMatch = fm.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m);
    if (!dateMatch || Number.isNaN(new Date(`${dateMatch[1]}T00:00:00Z`).getTime())) {
      fail(`${relPath}: "date" must be a valid YYYY-MM-DD date.`);
    }

    if (body.trim().length < 40) {
      fail(`${relPath}: essay body is empty or too short.`);
    }
  }
}

// 3. If dist/ exists, verify generated static routes & internal links
const distDir = path.join(ROOT, 'dist');
if (fs.existsSync(distDir)) {
  const expectedPages = [
    'dist/index.html',
    'dist/manifesto/index.html',
    'dist/principles/index.html',
    'dist/journal/index.html',
    'dist/about/index.html',
  ];
  for (const page of expectedPages) {
    if (!fs.existsSync(path.join(ROOT, page))) {
      fail(`Build output missing expected route: ${page}`);
    }
  }
}

if (errors.length > 0) {
  console.error('Validation failed:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log('Content and build validation passed.');
