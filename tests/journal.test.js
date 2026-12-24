import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { decodeHtmlEntities } from '../src/lib/markdown.js';
import { formatMonthYear } from '../src/lib/site.js';

const ROOT = process.cwd();
const JOURNAL_DIR = path.join(ROOT, 'content/journal');
const FRONTMATTER_RE = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n([\s\S]*)$/;
const SLUG_FILE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;

function parseEssay(file) {
  const raw = fs.readFileSync(path.join(JOURNAL_DIR, file), 'utf8');
  const match = raw.match(FRONTMATTER_RE);
  assert.ok(match, `${file}: missing --- YAML frontmatter block`);

  const data = yaml.load(match[1], { schema: yaml.JSON_SCHEMA });
  const isMapping = Boolean(data) && typeof data === 'object' && !Array.isArray(data);
  assert.equal(isMapping, true, `${file}: frontmatter must be a YAML mapping`);

  const fields = {};
  for (const key of ['title', 'subtitle', 'author', 'date']) {
    assert.equal(typeof data[key], 'string', `${file}: "${key}" must be a string`);
    fields[key] = data[key].trim();
    assert.ok(fields[key], `${file}: "${key}" cannot be empty`);
  }
  return { slug: file.replace(/\.md$/, ''), ...fields, body: match[2].trim() };
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

test('journal: essay slugs, YAML frontmatter, and prose', () => {
  assert.equal(fs.existsSync(JOURNAL_DIR), true, 'content/journal directory must exist');
  const entries = fs.readdirSync(JOURNAL_DIR, { withFileTypes: true }).filter((e) => e.name !== '.DS_Store');
  assert.ok(entries.length >= 1, 'Expected at least one essay in content/journal/');

  const seenTitles = new Set();
  for (const entry of entries) {
    assert.equal(entry.isSymbolicLink(), false, `${entry.name}: symlink not allowed`);
    assert.equal(entry.isFile(), true, `${entry.name}: must be a regular file`);
    assert.match(entry.name, SLUG_FILE_RE, `${entry.name}: filename must be kebab-case .md`);
    assert.notEqual(entry.name, 'essay-title.md', 'Rename placeholder essay-title.md before opening a PR');

    const { title, subtitle, date, body } = parseEssay(entry.name);
    assert.ok(title.length <= 120, `${entry.name}: title exceeds 120 characters`);
    assert.ok(subtitle.length <= 260, `${entry.name}: subtitle exceeds 260 characters`);
    assert.equal(seenTitles.has(title.toLowerCase()), false, `${entry.name}: duplicate title "${title}"`);
    seenTitles.add(title.toLowerCase());
    assert.equal(isValidIsoDate(date), true, `${entry.name}: "${date}" must be a valid YYYY-MM-DD date`);

    const wordCount = body.split(/\s+/).filter(Boolean).length;
    assert.ok(wordCount >= 40, `${entry.name}: essay body is too short (${wordCount} words)`);
  }
});

test('journal: built index ordering and essay pages', (t) => {
  const indexPath = path.join(ROOT, 'dist/journal/index.html');
  if (!fs.existsSync(indexPath)) return t.skip('dist/ not built yet');

  const indexText = decodeHtmlEntities(fs.readFileSync(indexPath, 'utf8'));
  assert.ok(indexText.includes('Submit essay via PR'), 'dist/journal/index.html: missing PR submission link');

  const essays = fs
    .readdirSync(JOURNAL_DIR)
    .filter((file) => file.endsWith('.md'))
    .map(parseEssay)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

  let lastPos = -1;
  for (const { slug, title, subtitle, author, date } of essays) {
    const pos = indexText.indexOf(title);
    assert.notEqual(pos, -1, `dist/journal/index.html: missing "${title}"`);
    assert.ok(pos > lastPos, `dist/journal/index.html: "${title}" is out of date order`);
    lastPos = pos;
    assert.ok(indexText.includes(author), `dist/journal/index.html: missing author "${author}"`);

    const essayHtml = fs.readFileSync(path.join(ROOT, 'dist/journal', slug, 'index.html'), 'utf8');
    const essayText = decodeHtmlEntities(essayHtml);
    const editUrlRe = new RegExp(`https://github\\.com/[^/]+/[^/]+/edit/[^"']+?/content/journal/${slug}\\.md`);

    assert.ok(essayText.includes(title), `${slug}: missing title`);
    assert.ok(essayText.includes(subtitle), `${slug}: missing subtitle`);
    assert.ok(essayText.includes(`By ${author}`), `${slug}: missing "By ${author}"`);
    assert.ok(essayHtml.includes(`datetime="${date}"`), `${slug}: missing datetime="${date}"`);
    assert.ok(essayText.includes(formatMonthYear(date)), `${slug}: missing formatted date`);
    assert.match(essayHtml, editUrlRe, `${slug}: missing GitHub edit link`);
  }
});
