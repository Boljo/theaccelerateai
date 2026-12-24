const NAMED_ENTITIES = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
  ['quot', '"'],
  ['apos', "'"],
]);

const EDGE_HR_RE = /^(?:\s*<hr\b[^>]*>\s*)+|(?:\s*<hr\b[^>]*>\s*)+$/gi;

function stripEdgeHr(html) {
  return html.replace(EDGE_HR_RE, '').trim();
}

function extractRuleHtml(blockquoteInner) {
  const flat = blockquoteInner
    .trim()
    .replace(/<\/p>\s*<p(?:\s[^>]*)?>/gi, '<br /><br />')
    .replace(/<\/?p(?:\s[^>]*)?>/gi, '')
    .trim();

  const prefix =
    flat.match(/^<(strong|b|em|i)>Rule:<\/\1>\s*/i) ||
    flat.match(/^<(strong|b|em|i)>Rule<\/\1>:\s*/i) ||
    flat.match(/^Rule:\s*/i);

  if (!prefix) return null;
  return flat.slice(prefix[0].length).replace(/^(?:<br\s*\/?>\s*)+/i, '').trim();
}

export function decodeHtmlEntities(html = '') {
  return html.replace(
    /&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi,
    (match, dec, hex, name) => {
      if (name) return NAMED_ENTITIES.get(name.toLowerCase()) ?? match;
      const codePoint = Number.parseInt(dec || hex, dec ? 10 : 16);
      return codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : match;
    }
  );
}

export function parseHomeHtml(compiledHtml = '') {
  const paragraphs = Array.from(
    compiledHtml.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi),
    (match) => match[1].trim()
  ).filter(Boolean);

  return {
    thesisHtml: paragraphs[0] || '',
    axioms: paragraphs.slice(1),
  };
}

export function parseSectionsHtml(compiledHtml = '') {
  let html = stripEdgeHr(compiledHtml);
  let codaHtml = '';

  const lastHr = [...html.matchAll(/<hr\b[^>]*>/gi)].at(-1);
  if (lastHr) {
    const tail = html.slice(lastHr.index + lastHr[0].length).trim();
    if (tail && !/<h2\b/i.test(tail)) {
      codaHtml = tail;
      html = stripEdgeHr(html.slice(0, lastHr.index));
    }
  }

  const headings = [...html.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi)];
  if (headings.length === 0) {
    return { introHtml: html, sections: [], codaHtml };
  }

  const introHtml = stripEdgeHr(html.slice(0, headings[0].index));
  const seenIds = new Set();

  const sections = headings.map((heading, idx) => {
    const [fullHeading, attrs, innerTitle] = heading;
    const nextHeading = headings[idx + 1];
    const sectionHtml = html.slice(
      heading.index + fullHeading.length,
      nextHeading?.index ?? html.length
    );

    let ruleHtml;
    const bodyHtml = stripEdgeHr(
      sectionHtml.replace(
        /<blockquote(?:\s[^>]*)?>([\s\S]*?)<\/blockquote>/gi,
        (full, inner) => {
          if (ruleHtml !== undefined) return full;
          const extracted = extractRuleHtml(inner);
          if (extracted === null) return full;
          ruleHtml = extracted;
          return '';
        }
      )
    );

    const num = String(idx + 1).padStart(2, '0');
    const titleHtml = innerTitle.trim().replace(/^\d+\.\s*/, '');
    const title = decodeHtmlEntities(titleHtml.replace(/<[^>]+>/g, '')).trim();
    const existingId = attrs.match(/(?:^|\s)id=["']([^"']+)["']/i)?.[1]?.trim();
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const baseId = existingId || slug || `section-${num}`;

    let id = baseId;
    for (let n = 1; seenIds.has(id); n++) id = `${baseId}-${n}`;
    seenIds.add(id);

    return { num, id, title, titleHtml, bodyHtml, ruleHtml };
  });

  return { introHtml, sections, codaHtml };
}
