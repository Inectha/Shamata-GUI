import type { LanguageId } from '../types/chess';
import type { TacticalMotifId } from './motifTagger';

export interface MotifGrammar {
  badge: string;
  indefinite: string;
  decisiveClause: string;
}

/**
 * Single source of truth for grammatically inflected tactical motif phrases
 * shared by both commentary pipelines:
 * - Live Studio (`shamataStory.ts`)
 * - Analyze Game / Broadcast / PDF Secondant (`secondantCommentary.ts`)
 */
export const MOTIF_GRAMMAR_NL: Record<TacticalMotifId, MotifGrammar> = {
  backRankMate: {
    badge: 'achterlijnmat',
    indefinite: 'een achterlijnmat',
    decisiveClause: 'een beslissend achterlijnmat',
  },
  zugzwang: {
    badge: 'zetdwang',
    indefinite: 'zetdwang',
    decisiveClause: 'beslissende zetdwang',
  },
  interference: {
    badge: 'interferentie',
    indefinite: 'een interferentie',
    decisiveClause: 'een beslissende interferentie',
  },
  attraction: {
    badge: 'lokzet',
    indefinite: 'een lokzet',
    decisiveClause: 'een beslissende lokzet',
  },
  deflection: {
    badge: 'afleiding',
    indefinite: 'een afleiding',
    decisiveClause: 'een beslissende afleiding',
  },
  capturingDefender: {
    badge: 'uitschakelen van de verdediger',
    indefinite: 'het uitschakelen van de verdediger',
    decisiveClause: 'het beslissende uitschakelen van de verdediger',
  },
  trappedPiece: {
    badge: 'ingesloten stuk',
    indefinite: 'een ingesloten stuk',
    decisiveClause: 'een beslissend ingesloten stuk',
  },
  fork: {
    badge: 'vork',
    indefinite: 'een vork',
    decisiveClause: 'een beslissende vork',
  },
  skewer: {
    badge: 'spies',
    indefinite: 'een spies',
    decisiveClause: 'een beslissende spies',
  },
  pin: {
    badge: 'penning',
    indefinite: 'een penning',
    decisiveClause: 'een beslissende penning',
  },
  quietMove: {
    badge: 'stille tussenzet',
    indefinite: 'een stille tussenzet',
    decisiveClause: 'een beslissende stille tussenzet',
  },
};

export const MOTIF_GRAMMAR_EN: Record<TacticalMotifId, MotifGrammar> = {
  backRankMate: {
    badge: 'back-rank mate',
    indefinite: 'a back-rank mate',
    decisiveClause: 'a decisive back-rank mate',
  },
  zugzwang: {
    badge: 'zugzwang',
    indefinite: 'zugzwang',
    decisiveClause: 'decisive zugzwang',
  },
  interference: {
    badge: 'interference',
    indefinite: 'an interference tactic',
    decisiveClause: 'a decisive interference tactic',
  },
  attraction: {
    badge: 'attraction',
    indefinite: 'an attraction sacrifice',
    decisiveClause: 'a decisive attraction sacrifice',
  },
  deflection: {
    badge: 'deflection',
    indefinite: 'a deflection',
    decisiveClause: 'a decisive deflection',
  },
  capturingDefender: {
    badge: 'removing the defender',
    indefinite: 'removing the defender',
    decisiveClause: 'a decisive removal of the defender',
  },
  trappedPiece: {
    badge: 'trapped piece',
    indefinite: 'a trapped piece',
    decisiveClause: 'a decisive trapped piece',
  },
  fork: {
    badge: 'fork',
    indefinite: 'a fork',
    decisiveClause: 'a decisive fork',
  },
  skewer: {
    badge: 'skewer',
    indefinite: 'a skewer',
    decisiveClause: 'a decisive skewer',
  },
  pin: {
    badge: 'pin',
    indefinite: 'a pin',
    decisiveClause: 'a decisive pin',
  },
  quietMove: {
    badge: 'quiet move',
    indefinite: 'a quiet move',
    decisiveClause: 'a decisive quiet move',
  },
};

export function getMotifGrammar(motifId: TacticalMotifId, lang: LanguageId): MotifGrammar {
  return lang === 'nl' ? MOTIF_GRAMMAR_NL[motifId] : MOTIF_GRAMMAR_EN[motifId];
}

export function formatMotifIndefiniteClause(motifId: string, lang: LanguageId): string {
  const table = lang === 'nl' ? MOTIF_GRAMMAR_NL : MOTIF_GRAMMAR_EN;
  const entry = (table as Record<string, MotifGrammar>)[motifId];
  if (entry) return entry.indefinite;
  return motifId;
}

/**
 * Formats a concrete GM "Only-Move / Cliff-Edge" note when #1 far outpaces #2.
 */
export function formatOnlyMoveGapNote(
  bestSan: string,
  gapCp: number,
  isNl: boolean
): string | null {
  if (!bestSan || !Number.isFinite(gapCp) || gapCp < 140) return null;
  const pawns = (gapCp / 100).toFixed(1);
  if (isNl) {
    return `Smalle ontsnapping: alleen ${bestSan} houdt stand — het alternatief zakt meteen ~${pawns} pionnen weg.`;
  }
  return `Narrow escape: only ${bestSan} holds — alternatives drop roughly ${pawns} pawns immediately.`;
}

/**
 * Formats an "engine equality != human equality" note (Dvoretsky/Nunn principle)
 * when the objective evaluation is near equal but practical sharpness/risk is high.
 */
export function formatHumanEqualityWarning(
  objCp: number,
  sharpness: number,
  riskScore: number,
  isNl: boolean
): string | null {
  if (!Number.isFinite(objCp) || Math.abs(objCp) > 45) return null;
  if (sharpness < 60 && riskScore < 55) return null;
  if (isNl) {
    return 'Objectief gelijk, maar voor een mens geen rustige stelling: één onnauwkeurigheid kantelt het direct.';
  }
  return 'Objectively equal, yet anything but comfortable for a human: a single slip flips the board.';
}
