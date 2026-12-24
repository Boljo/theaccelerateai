import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import { decodeHtmlEntities, parseHomeHtml, parseSectionsHtml } from '../src/lib/markdown.js';
import {
  formatMonthYear,
  githubEditUrl,
  githubNewEssayUrl,
  isActivePath,
  normalizeBasePath,
  sortJournalEntries,
  withBase,
} from '../src/lib/site.js';

const ROOT = process.cwd();

async function renderPage(markdown, relPath) {
  const raw = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  const { code: html } = await markdown.render(raw);
  return { raw, html };
}

function assertValidSections(file, sections) {
  assert.ok(sections.length >= 1, `${file}: expected at least one ## section`);
  const seenIds = new Set();
  for (const section of sections) {
    assert.ok(section.id, `${file}: section ${section.num} missing anchor id`);
    assert.equal(seenIds.has(section.id), false, `${file}: duplicate anchor id "${section.id}"`);
    seenIds.add(section.id);
    assert.ok(section.title, `${file}: section ${section.num} missing title`);
    assert.ok(section.bodyHtml, `${file}: "${section.title}" missing body`);
  }
}

test('content: core Markdown pages compile cleanly', async () => {
  const markdown = await createMarkdownProcessor();

  const home = await renderPage(markdown, 'content/home.md');
  const homeBlocks = home.raw.trim().split(/\r?\n\s*\r?\n/).filter(Boolean);
  const parsedHome = parseHomeHtml(home.html);
  assert.ok(parsedHome.thesisHtml, 'home.md: missing opening thesis');
  assert.ok(parsedHome.axioms.length >= 1, 'home.md: expected at least one axiom');
  assert.equal(parsedHome.axioms.length + 1, homeBlocks.length, 'home.md: blocks must all be paragraphs');

  const manifesto = await renderPage(markdown, 'content/manifesto.md');
  const { sections: manifestoSections } = parseSectionsHtml(manifesto.html);
  assertValidSections('manifesto.md', manifestoSections);
  const numbers = Array.from(manifesto.raw.matchAll(/^##\s+(\d+)\.\s+/gm), (m) => Number(m[1]));
  if (numbers.length > 0) {
    assert.deepEqual(numbers, manifestoSections.map((_, i) => i + 1), 'manifesto.md: numbers must be sequential');
  }

  const principles = await renderPage(markdown, 'content/principles.md');
  const { sections: principleSections } = parseSectionsHtml(principles.html);
  assertValidSections('principles.md', principleSections);
  assert.equal(principleSections.length, (principles.raw.match(/^##\s+.+$/gm) || []).length);
  for (const section of principleSections) {
    assert.ok(section.ruleHtml, `principles.md: "${section.title}" missing "> **Rule:** ..." callout`);
  }

  const about = await renderPage(markdown, 'content/about.md');
  assert.match(about.html, /<p>[\s\S]{80,}<\/p>/, 'about.md: expected substantive prose');
});

test('content: HTML section parser and entity decoding', () => {
  const home = parseHomeHtml('<p>First thesis.</p>\r\n<p>  </p>\n<p class="lead">Axiom one.</p>');
  assert.equal(home.thesisHtml, 'First thesis.');
  assert.deepEqual(home.axioms, ['Axiom one.']);

  const parsed = parseSectionsHtml([
    '<p>Opening framing.</p>',
    '<h2 id="1-law-compute">1. Law &#x26; <em>Compute</em></h2><p>Claim body.</p>',
    '<blockquote><p>"Source code is speech."</p></blockquote>',
    '<blockquote><p><strong>Rule:</strong> Keep weights public.</p></blockquote>',
    '<h2>Overview</h2><p>Second.</p>',
    '<h2>Overview</h2><p>Duplicate heading.</p>',
    '<hr /><p><em>Closing line.</em></p>',
  ].join('\n'));

  const [first, second, third] = parsed.sections;
  assert.equal(parsed.introHtml, '<p>Opening framing.</p>');
  assert.equal(first.num, '01');
  assert.equal(first.title, 'Law & Compute');
  assert.equal(first.titleHtml, 'Law &#x26; <em>Compute</em>');
  assert.match(first.bodyHtml, /<blockquote>[\s\S]*Source code is speech/);
  assert.equal(first.ruleHtml, 'Keep weights public.');
  assert.deepEqual([second.id, third.id], ['overview', 'overview-1']);
  assert.equal(parsed.codaHtml, '<p><em>Closing line.</em></p>');

  const introHr = parseSectionsHtml('<p>Intro.</p>\n<hr />\n<h2>First</h2>\n<p>Body.</p>');
  assert.equal(introHr.codaHtml, '');
  assert.equal(introHr.sections.length, 1);
  assert.equal(decodeHtmlEntities('Numbers Aren&#39;t &amp; Won&#x27;t'), "Numbers Aren't & Won't");
});

test('content: site URL, base path, date, and sort helpers', () => {
  assert.equal(normalizeBasePath('/'), '');
  assert.equal(normalizeBasePath('/theaccelerateai/'), '/theaccelerateai');
  assert.equal(withBase('//manifesto', '/'), '/manifesto');
  assert.equal(withBase('/', '/theaccelerateai'), '/theaccelerateai/');
  assert.equal(withBase('/manifesto', 'theaccelerateai/'), '/theaccelerateai/manifesto');
  assert.equal(withBase('#thesis', '/theaccelerateai'), '#thesis');
  assert.equal(withBase('https://example.com', '/theaccelerateai'), 'https://example.com');

  assert.equal(isActivePath('/journal', '/journal/essay-slug/', '/'), true);
  assert.equal(isActivePath('/', '/manifesto', '/'), false);
  assert.equal(isActivePath('/journal', '/theaccelerateai/journal/slug', '/theaccelerateai'), true);

  assert.match(githubEditUrl('/content/home.md'), /\/edit\/.+\/content\/home\.md$/);
  assert.match(githubEditUrl('content/journal'), /\/tree\/.+\/content\/journal$/);
  assert.match(githubNewEssayUrl('2026-12-24'), /filename=content%2Fjournal%2Fessay-title\.md/);
  assert.equal(formatMonthYear('2026-12-20'), 'December 2026');
  assert.equal(formatMonthYear('2026-02-31'), '2026-02-31');

  const sorted = sortJournalEntries([
    { id: 'zebra', data: { date: '2026-12-20' } },
    { id: 'alpha', data: { date: '2026-12-20' } },
    { id: 'newest', data: { date: '2026-12-24' } },
  ]);
  assert.deepEqual(sorted.map((e) => e.id), ['newest', 'alpha', 'zebra']);
});
