import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  withBase,
  githubEditUrl,
  githubNewEssayUrl,
  formatMonthYear,
  parseHomeMarkdown,
  parseSplitMarkdown,
} from '../src/site.js';

const ROOT = process.cwd();

test('core Markdown files exist and match structural invariants', () => {
  const home = fs.readFileSync(path.join(ROOT, 'content/home.md'), 'utf8').trim();
  const homeBlocks = home.split(/\n\s*\n/).filter(Boolean);
  assert.equal(homeBlocks.length, 4, 'home.md must contain 1 thesis + 3 axiom paragraphs');

  const manifesto = fs.readFileSync(path.join(ROOT, 'content/manifesto.md'), 'utf8');
  const manifestoHeadings = manifesto.match(/^##\s+\d+\.\s+.+$/gm) || [];
  assert.equal(manifestoHeadings.length, 7, 'manifesto.md must contain 7 numbered ## headings');
  assert.match(manifesto, /\n---\n/, 'manifesto.md must include closing --- coda divider');

  const principles = fs.readFileSync(path.join(ROOT, 'content/principles.md'), 'utf8');
  const principleHeadings = principles.match(/^##\s+.+$/gm) || [];
  const principleRules = principles.match(/^>\s+\*\*Rule:\*\*\s+.+$/gm) || [];
  assert.equal(principleHeadings.length, 5, 'principles.md must contain 5 ## headings');
  assert.equal(principleRules.length, 5, 'principles.md must contain 5 > **Rule:** lines');

  const about = fs.readFileSync(path.join(ROOT, 'content/about.md'), 'utf8').trim();
  assert.ok(about.length > 100, 'about.md must not be empty');
});

test('parseHomeMarkdown splits opening statement and axioms cleanly', () => {
  const html = '<p>First thesis.</p>\n<p>Axiom one.</p>\n<p>Axiom two.</p>';
  const parsed = parseHomeMarkdown(html);
  assert.equal(parsed.thesisHtml, 'First thesis.');
  assert.deepEqual(parsed.axioms, ['Axiom one.', 'Axiom two.']);
});

test('parseSplitMarkdown extracts intro, numbered sections, Rule callouts, and coda', () => {
  const html = [
    '<p>Opening framing.</p>',
    '<h2 id="1-first-claim">1. First claim</h2>',
    '<p>Claim body.</p>',
    '<blockquote>\n<p><strong>Rule:</strong> Keep weights public.</p>\n</blockquote>',
    '<hr />',
    '<p><em>Closing line.</em></p>',
  ].join('\n');

  const parsed = parseSplitMarkdown(html);
  assert.equal(parsed.introHtml, '<p>Opening framing.</p>');
  assert.equal(parsed.sections.length, 1);
  assert.equal(parsed.sections[0].num, '01');
  assert.equal(parsed.sections[0].title, 'First claim');
  assert.equal(parsed.sections[0].bodyHtml, '<p>Claim body.</p>');
  assert.equal(parsed.sections[0].ruleHtml, 'Keep weights public.');
  assert.equal(parsed.codaHtml, '<p><em>Closing line.</em></p>');
});

test('URL and date helpers format paths and GitHub PR links deterministically', () => {
  assert.equal(withBase('/', '/'), '/');
  assert.equal(withBase('/manifesto', '/'), '/manifesto');
  assert.equal(withBase('/', '/theaccelerateai'), '/theaccelerateai/');
  assert.equal(withBase('/manifesto', '/theaccelerateai'), '/theaccelerateai/manifesto');
  assert.match(githubEditUrl('/content/home.md'), /\/edit\/[^/]+\/content\/home\.md$/);
  assert.match(githubNewEssayUrl(), /filename=content%2Fjournal%2Fessay-title\.md/);
  assert.match(githubNewEssayUrl(), /author%3A\+%22%22/);
  assert.equal(formatMonthYear('2026-12-20'), 'December 2026');
});
