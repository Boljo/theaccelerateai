export interface SplitSection {
  num: string;
  id: string;
  title: string;
  bodyHtml: string;
  ruleHtml?: string;
}

export interface ParsedDocument {
  introHtml: string;
  sections: SplitSection[];
  codaHtml: string;
}

function stripLeadingNumber(rawTitle: string): string {
  return rawTitle.replace(/^\d+\.\s*/, '').trim();
}

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, '').trim();
}

export function parseHomeMarkdown(compiledHtml: string): {
  thesisHtml: string;
  axioms: string[];
} {
  const matches = Array.from(compiledHtml.matchAll(/<p>([\s\S]*?)<\/p>/g)).map((m) =>
    m[1].trim()
  );
  return {
    thesisHtml: matches[0] || '',
    axioms: matches.slice(1),
  };
}

export function parseSplitMarkdown(compiledHtml: string): ParsedDocument {
  let workingHtml = compiledHtml;
  let codaHtml = '';

  const hrParts = workingHtml.split(/<hr\s*\/?>/i);
  if (hrParts.length > 1) {
    codaHtml = hrParts.pop()!.trim();
    workingHtml = hrParts.join('<hr />');
  }

  const h2Regex = /<h2(?:\s+id="([^"]*)")?[^>]*>([\s\S]*?)<\/h2>/gi;
  const headings: Array<{ fullMatch: string; index: number; id: string; rawTitle: string }> = [];

  let match: RegExpExecArray | null;
  while ((match = h2Regex.exec(workingHtml)) !== null) {
    headings.push({
      fullMatch: match[0],
      index: match.index,
      id: match[1] || '',
      rawTitle: stripTags(match[2]),
    });
  }

  if (headings.length === 0) {
    return { introHtml: workingHtml.trim(), sections: [], codaHtml };
  }

  const introHtml = workingHtml.slice(0, headings[0].index).trim();
  const sections: SplitSection[] = headings.map((h, idx) => {
    const start = h.index + h.fullMatch.length;
    const end = idx + 1 < headings.length ? headings[idx + 1].index : workingHtml.length;
    let chunk = workingHtml.slice(start, end).trim();
    let ruleHtml: string | undefined;

    const bqMatch = chunk.match(/<blockquote>([\s\S]*?)<\/blockquote>/i);
    if (bqMatch) {
      const inner = bqMatch[1]
        .replace(/<\/?p>/gi, '')
        .trim()
        .replace(/^<strong>(?:Rule|Implication):<\/strong>\s*/i, '')
        .trim();
      ruleHtml = inner;
      chunk = chunk.replace(bqMatch[0], '').trim();
    }

    const num = String(idx + 1).padStart(2, '0');
    const cleanTitle = stripLeadingNumber(h.rawTitle);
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
