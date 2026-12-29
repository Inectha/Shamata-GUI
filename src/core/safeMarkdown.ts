/**
 * Zero-dependency, linear-time O(n) safe Markdown parser for untrusted GitHub
 * release notes. Contains ZERO HTML passthrough, ZERO dangerouslySetInnerHTML
 * output, and ZERO backtracking regexes (immune to ReDoS).
 */

export const SAFE_MARKDOWN_MAX_BYTES = 64 * 1024;
export const IN_APP_END_MARKER = '<!-- in-app-end -->';

export type SafeInlineNode =
  | { type: 'text'; value: string }
  | { type: 'bold'; children: SafeInlineNode[] }
  | { type: 'italic'; children: SafeInlineNode[] }
  | { type: 'code'; value: string }
  | { type: 'link'; label: string; url: string };

export type SafeBlockNode =
  | { type: 'heading'; level: 1 | 2 | 3; children: SafeInlineNode[] }
  | { type: 'paragraph'; children: SafeInlineNode[] }
  | { type: 'list'; ordered: boolean; items: SafeInlineNode[][] }
  | { type: 'blockquote'; children: SafeInlineNode[] }
  | { type: 'codeblock'; lang: string; code: string }
  | { type: 'table'; headers: SafeInlineNode[][]; rows: SafeInlineNode[][][] }
  | { type: 'hr' };

export interface SafeMarkdownResult {
  blocks: SafeBlockNode[];
  truncated: boolean;
}

/**
 * Strictly allows only clean https:// URLs. Rejects javascript:, data:, file:,
 * protocol-relative (//), control-char obfuscation, and whitespace tricks.
 */
export function sanitizeHttpsUrl(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  // Strip ASCII control characters & leading/trailing whitespace before parsing
  let cleaned = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code <= 31 || code === 127) continue;
    cleaned += raw[i];
  }
  cleaned = cleaned.trim();
  if (!cleaned || cleaned.startsWith('//')) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseInline(input: string, depth = 0): SafeInlineNode[] {
  const nodes: SafeInlineNode[] = [];
  if (!input) return nodes;
  // Hard recursion cap prevents pathological nesting
  if (depth > 4) {
    return [{ type: 'text', value: input }];
  }

  let i = 0;
  let textBuf = '';
  // Fast negative-cache positions prevent O(n^2) scanning on unclosed delimiters
  let noTick = false;
  let noCloseBracket = false;
  let noDoubleStar = false;
  let noSingleStar = false;
  const flushText = () => {
    if (textBuf) {
      nodes.push({ type: 'text', value: textBuf });
      textBuf = '';
    }
  };

  while (i < input.length) {
    const ch = input[i];

    // Inline code: `...`
    if (ch === '`' && !noTick) {
      const end = input.indexOf('`', i + 1);
      if (end > i + 1) {
        flushText();
        nodes.push({ type: 'code', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
      noTick = true;
      textBuf += ch;
      i++;
      continue;
    }

    // Link: [label](url)
    if (ch === '[' && !noCloseBracket) {
      const closeBracket = input.indexOf(']', i + 1);
      if (closeBracket === -1) {
        noCloseBracket = true;
      } else if (closeBracket > i + 1 && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen > closeBracket + 2) {
          const label = input.slice(i + 1, closeBracket);
          const rawUrl = input.slice(closeBracket + 2, closeParen);
          const safeUrl = sanitizeHttpsUrl(rawUrl);
          flushText();
          if (safeUrl) {
            nodes.push({ type: 'link', label, url: safeUrl });
          } else {
            // Render unsafe link text plainly without making it clickable
            nodes.push({ type: 'text', value: label });
          }
          i = closeParen + 1;
          continue;
        }
      }
      textBuf += ch;
      i++;
      continue;
    }

    // Bold: **...**
    if (ch === '*' && input[i + 1] === '*' && !noDoubleStar) {
      const end = input.indexOf('**', i + 2);
      if (end > i + 2) {
        flushText();
        nodes.push({ type: 'bold', children: parseInline(input.slice(i + 2, end), depth + 1) });
        i = end + 2;
        continue;
      }
      noDoubleStar = true;
      textBuf += '**';
      i += 2;
      continue;
    }

    // Italic: *...*
    if (ch === '*' && input[i + 1] !== '*' && !noSingleStar) {
      const end = input.indexOf('*', i + 1);
      if (end > i + 1) {
        flushText();
        nodes.push({ type: 'italic', children: parseInline(input.slice(i + 1, end), depth + 1) });
        i = end + 1;
        continue;
      }
      noSingleStar = true;
      textBuf += ch;
      i++;
      continue;
    }

    // Neutralize inline HTML tags by leaving them as plain literal text
    textBuf += ch;
    i++;
  }

  flushText();
  return nodes;
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((c) => c.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const cells = splitTableRow(line);
  if (cells.length === 0) return false;
  return cells.every((c) => c.length > 0 && /^:?-{2,}:?$/.test(c));
}

function isHorizontalRule(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed.length < 3) return false;
  const ch = trimmed[0];
  if (ch !== '-' && ch !== '*' && ch !== '_') return false;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] !== ch && trimmed[i] !== ' ') return false;
  }
  return true;
}

function isBulletLine(line: string): string | null {
  const trimmed = line.trimStart();
  if ((trimmed.startsWith('- ') || trimmed.startsWith('* ')) && trimmed.length > 2) {
    return trimmed.slice(2);
  }
  return null;
}

function isOrderedLine(line: string): string | null {
  const trimmed = line.trimStart();
  let j = 0;
  while (j < trimmed.length && j < 6 && trimmed.charCodeAt(j) >= 48 && trimmed.charCodeAt(j) <= 57) {
    j++;
  }
  if (j > 0 && trimmed[j] === '.' && trimmed[j + 1] === ' ') {
    return trimmed.slice(j + 2);
  }
  return null;
}

export function parseSafeMarkdown(rawInput: string): SafeMarkdownResult {
  if (!rawInput || typeof rawInput !== 'string') {
    return { blocks: [], truncated: false };
  }

  let truncated = false;
  let source = rawInput;

  // Respect explicit <!-- in-app-end --> split marker before capping length
  const markerIdx = source.indexOf(IN_APP_END_MARKER);
  if (markerIdx >= 0) {
    source = source.slice(0, markerIdx);
    truncated = true;
  }

  if (source.length > SAFE_MARKDOWN_MAX_BYTES) {
    source = source.slice(0, SAFE_MARKDOWN_MAX_BYTES);
    truncated = true;
  }

  const lines = source.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const blocks: SafeBlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Blank line
    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().slice(0, 24);
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'codeblock', lang, code: codeLines.join('\n') });
      continue;
    }

    // HTML comments skipped silently (never rendered)
    if (trimmed.startsWith('<!--') && trimmed.endsWith('-->')) {
      i++;
      continue;
    }

    // Heading (#, ##, ###)
    if (trimmed.startsWith('#')) {
      let hashes = 0;
      while (hashes < trimmed.length && trimmed[hashes] === '#') hashes++;
      if (hashes >= 1 && hashes <= 6 && trimmed[hashes] === ' ') {
        const level = Math.min(3, hashes) as 1 | 2 | 3;
        blocks.push({ type: 'heading', level, children: parseInline(trimmed.slice(hashes + 1).trim()) });
        i++;
        continue;
      }
    }

    // Horizontal rule
    if (isHorizontalRule(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', children: parseInline(quoteLines.join(' ')) });
      continue;
    }

    // GFM Table (header row + separator row)
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      lines[i + 1].includes('|') &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(line).map((c) => parseInline(c));
      const rows: SafeInlineNode[][][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        rows.push(splitTableRow(lines[i]).map((c) => parseInline(c)));
        i++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Unordered list
    if (isBulletLine(line) !== null) {
      const items: SafeInlineNode[][] = [];
      while (i < lines.length) {
        const item = isBulletLine(lines[i]);
        if (item === null) break;
        items.push(parseInline(item));
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    // Ordered list
    if (isOrderedLine(line) !== null) {
      const items: SafeInlineNode[][] = [];
      while (i < lines.length) {
        const item = isOrderedLine(lines[i]);
        if (item === null) break;
        items.push(parseInline(item));
        i++;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    // Paragraph (coalesce consecutive plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const curTrim = cur.trim();
      if (
        !curTrim ||
        curTrim.startsWith('#') ||
        curTrim.startsWith('```') ||
        curTrim.startsWith('>') ||
        isHorizontalRule(curTrim) ||
        isBulletLine(cur) !== null ||
        isOrderedLine(cur) !== null ||
        (curTrim.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(curTrim);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', children: parseInline(paraLines.join(' ')) });
    } else {
      i++;
    }
  }

  return { blocks, truncated };
}
