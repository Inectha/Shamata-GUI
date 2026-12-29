import type { LanguageId } from '../types/chess';

export type ProseLintRuleId =
  | 'LINT_DECIDED_AS_BALANCED'
  | 'LINT_EN_INDEFINITE_ARTICLE'
  | 'LINT_NL_BROKEN_GRAMMAR'
  | 'LINT_NL_DUNGLISH'
  | 'LINT_NO_PLUS_ZERO'
  | 'LINT_NO_PIPE_BOILERPLATE'
  | 'LINT_PDF_SENTENCE_BUDGET'
  | 'LINT_CONSECUTIVE_DUP_OPENER';

export interface ProseLintViolation {
  rule: ProseLintRuleId;
  excerpt: string;
  detail: string;
}

export interface ProseLintInput {
  text: string;
  lang: LanguageId;
  evalCp?: number | null;
  evalMate?: number | null;
  isPdf?: boolean;
}

const DECIDED_BALANCED_RE =
  /\b(?:dynamisch evenwicht|in evenwicht|evenwichtige stelling|dynamic balance|balanced position|sound structure|holds the balance|gezonde structuur zonder onmiddellijke)\b/i;

const EN_BAD_ARTICLE_RE =
  /\ba\s+(?:attraction|interference|only-move|underpromotion|outpost|open|endgame|active|exposed|isolated)\b/i;

const NL_BROKEN_GRAMMAR_RE =
  /\been\s+(?:beslissende?\s+)?(?:uitschakelen|zetdwang)\b|\been\s+ingesloten\s+(?!stuk\b)/i;

const NL_DUNGLISH_RE =
  /\b(?:outpost|last book move|removing the defender|back-rank mate|trapped piece|refutation of|stronger line|decisive initiative)\b/i;

const PLUS_ZERO_RE = /\+0\.00\b/;

const PIPE_BOILERPLATE_RE =
  /(?:Inaccuracy|Mistake|Blunder|Onnauwkeurigheid|Fout)\.\s+\S+\s+(?:was best|was beter)\.\s*\|/i;

function stripPgnTags(raw: string): string {
  return raw.replace(/\[%[a-zA-Z]+\s+[^\]]+\]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function lintAnalysisProse(input: ProseLintInput): ProseLintViolation[] {
  const violations: ProseLintViolation[] = [];
  const raw = input.text ?? '';
  if (!raw.trim()) return violations;

  const clean = stripPgnTags(raw);
  const isNl = input.lang === 'nl';

  const hasDecidedMate = typeof input.evalMate === 'number' && input.evalMate !== 0;
  const hasDecidedCp = typeof input.evalCp === 'number' && Math.abs(input.evalCp) >= 250;
  if (hasDecidedMate || hasDecidedCp) {
    const m = DECIDED_BALANCED_RE.exec(clean);
    if (m) {
      violations.push({
        rule: 'LINT_DECIDED_AS_BALANCED',
        excerpt: m[0],
        detail: `Decided eval (${hasDecidedMate ? `#${input.evalMate}` : `${input.evalCp}cp`}) described as balanced/calm.`,
      });
    }
  }

  if (!isNl) {
    const m = EN_BAD_ARTICLE_RE.exec(clean);
    if (m) {
      violations.push({
        rule: 'LINT_EN_INDEFINITE_ARTICLE',
        excerpt: m[0],
        detail: `Use "an" before vowel sound in "${m[0]}".`,
      });
    }
  } else {
    const gm = NL_BROKEN_GRAMMAR_RE.exec(clean);
    if (gm) {
      violations.push({
        rule: 'LINT_NL_BROKEN_GRAMMAR',
        excerpt: gm[0],
        detail: `Ungrammatical Dutch article/noun phrase "${gm[0]}".`,
      });
    }
    const dm = NL_DUNGLISH_RE.exec(clean);
    if (dm) {
      violations.push({
        rule: 'LINT_NL_DUNGLISH',
        excerpt: dm[0],
        detail: `English chess term leaked into Dutch prose: "${dm[0]}".`,
      });
    }
  }

  const pz = PLUS_ZERO_RE.exec(raw);
  if (pz) {
    violations.push({
      rule: 'LINT_NO_PLUS_ZERO',
      excerpt: pz[0],
      detail: 'Use "0.00" instead of "+0.00".',
    });
  }

  const bp = PIPE_BOILERPLATE_RE.exec(raw);
  if (bp) {
    violations.push({
      rule: 'LINT_NO_PIPE_BOILERPLATE',
      excerpt: bp[0],
      detail: 'Automated engine boilerplate was concatenated with a pipe separator.',
    });
  }

  if (input.isPdf) {
    const sentences = clean
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    for (const sentence of sentences) {
      // Ignore parenthetical PV lines when counting editorial sentence length
      const proseOnly = sentence.replace(/\([^)]*\)/g, '').trim();
      const wordCount = proseOnly.split(/\s+/).filter(Boolean).length;
      if (wordCount > 28) {
        violations.push({
          rule: 'LINT_PDF_SENTENCE_BUDGET',
          excerpt: proseOnly.slice(0, 72),
          detail: `PDF sentence has ${wordCount} words (budget <= 28).`,
        });
      }
    }
  }

  return violations;
}

export function lintGameCommentSequence(
  comments: string[],
  lang: LanguageId
): ProseLintViolation[] {
  const violations: ProseLintViolation[] = [];
  let prevOpener = '';
  for (const raw of comments) {
    const clean = stripPgnTags(raw);
    if (!clean) continue;
    const words = clean.toLowerCase().replace(/[^a-z0-9\s-]/g, '').split(/\s+/).filter(Boolean);
    if (words.length >= 3) {
      const opener = words.slice(0, 3).join(' ');
      if (prevOpener && opener === prevOpener) {
        violations.push({
          rule: 'LINT_CONSECUTIVE_DUP_OPENER',
          excerpt: clean.slice(0, 60),
          detail: `Consecutive comments share the same 3-word opener "${opener}".`,
        });
      }
      prevOpener = opener;
    }
    violations.push(...lintAnalysisProse({ text: raw, lang }));
  }
  return violations;
}
