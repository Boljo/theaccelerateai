import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const JOURNAL_DIR = path.join(process.cwd(), 'content/journal');

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return null;
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.+)$/);
    if (kv) {
      fields[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return { fields, body: match[2].trim() };
}

test('content/journal directory exists and has essays', () => {
  assert.equal(fs.existsSync(JOURNAL_DIR), true, 'content/journal directory must exist');
  const files = fs.readdirSync(JOURNAL_DIR).filter((f) => f.endsWith('.md'));
  assert.ok(files.length >= 1, 'Expected at least one Journal essay');
});

test('every Journal essay has valid slug, required metadata, real calendar date, and clean prose', () => {
  const files = fs.readdirSync(JOURNAL_DIR).filter((f) => f.endsWith('.md'));
  const seenTitles = new Set();

  for (const file of files) {
    assert.match(
      file,
      /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/,
      `${file}: slug must be lowercase words separated by hyphens`
    );

    const raw = fs.readFileSync(path.join(JOURNAL_DIR, file), 'utf8');
    const parsed = parseFrontmatter(raw);
    assert.ok(parsed, `${file}: missing valid --- frontmatter header`);

    const { fields, body } = parsed;
    for (const key of ['title', 'subtitle', 'author', 'date']) {
      assert.ok(fields[key] && fields[key].length > 0, `${file}: "${key}" must be non-empty`);
    }

    assert.ok(fields.title.length <= 90, `${file}: title exceeds 90 characters`);
    assert.ok(fields.subtitle.length <= 200, `${file}: subtitle exceeds 200 characters`);

    const titleKey = fields.title.toLowerCase();
    assert.equal(seenTitles.has(titleKey), false, `${file}: duplicate essay title "${fields.title}"`);
    seenTitles.add(titleKey);

    assert.match(fields.date, /^\d{4}-\d{2}-\d{2}$/, `${file}: date must match YYYY-MM-DD`);
    const parsedDate = new Date(`${fields.date}T00:00:00Z`);
    assert.equal(Number.isNaN(parsedDate.getTime()), false, `${file}: invalid date "${fields.date}"`);
    assert.equal(
      parsedDate.toISOString().slice(0, 10),
      fields.date,
      `${file}: non-existent calendar date "${fields.date}"`
    );

    const words = body.split(/\s+/).filter(Boolean);
    assert.ok(words.length >= 40, `${file}: essay body is too short (${words.length} words)`);

    const codeFences = (body.match(/^```/gm) || []).length;
    assert.equal(codeFences % 2, 0, `${file}: unclosed Markdown code fence`);
  }
});
