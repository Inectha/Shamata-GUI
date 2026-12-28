import type { LanguageId } from '../types/chess';

export type PawnStructureId =
  | 'iqp'
  | 'hanging_pawns'
  | 'carlsbad'
  | 'maroczy_bind'
  | 'slav_caro_wall'
  | 'french_chain'
  | 'kid_chain'
  | 'symmetric';

export interface PawnStructureClassification {
  id: PawnStructureId;
  label: string;
  planHint: string;
}

function parsePawnFiles(fen: string): { white: Map<number, number[]>; black: Map<number, number[]> } {
  const white = new Map<number, number[]>();
  const black = new Map<number, number[]>();
  const placement = (fen || '').trim().split(/\s+/)[0] || '';
  const ranks = placement.split('/');
  if (ranks.length !== 8) return { white, black };

  for (let rIdx = 0; rIdx < 8; rIdx++) {
    const rank = 8 - rIdx;
    let file = 0;
    for (const ch of ranks[rIdx]) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
      } else {
        if (ch === 'P') {
          white.set(file, [...(white.get(file) ?? []), rank]);
        } else if (ch === 'p') {
          black.set(file, [...(black.get(file) ?? []), rank]);
        }
        file += 1;
      }
    }
  }
  return { white, black };
}

function hasPawnAt(map: Map<number, number[]>, file: number, rank: number): boolean {
  return Boolean(map.get(file)?.includes(rank));
}

function hasAnyPawnOnFile(map: Map<number, number[]>, file: number): boolean {
  return (map.get(file)?.length ?? 0) > 0;
}

/**
 * Classifies canonical middlegame/endgame pawn structures from FEN only (0 external deps).
 */
export function classifyPawnStructure(
  fen: string,
  lang: LanguageId
): PawnStructureClassification | null {
  const { white, black } = parsePawnFiles(fen);
  const isNl = lang === 'nl';

  const make = (
    id: PawnStructureId,
    labelEn: string,
    labelNl: string,
    planEn: string,
    planNl: string
  ): PawnStructureClassification => ({
    id,
    label: isNl ? labelNl : labelEn,
    planHint: isNl ? planNl : planEn,
  });

  // 1. King's Indian Chain: White d5+e4 vs Black e5+d6
  if (
    hasPawnAt(white, 3, 5) &&
    hasPawnAt(white, 4, 4) &&
    hasPawnAt(black, 4, 5) &&
    hasPawnAt(black, 3, 6)
  ) {
    return make(
      'kid_chain',
      "King's Indian Chain",
      'Konings-Indische Keten',
      'White attacks queenside (c5); Black attacks kingside (f5).',
      'Wit valt aan op de damevleugel (c5); Zwart op de koningsvleugel (f5).'
    );
  }

  // 2. French Chain: White d4+e5 vs Black d5+e6
  if (
    hasPawnAt(white, 3, 4) &&
    hasPawnAt(white, 4, 5) &&
    hasPawnAt(black, 3, 5) &&
    hasPawnAt(black, 4, 6)
  ) {
    return make(
      'french_chain',
      'French Chain',
      'Franse Pionnenketen',
      'Fight over the base of the pawn chain (c5 / f6).',
      'Strijd om de basis van de pionnenketen (c5 / f6).'
    );
  }

  // 3. Maróczy Bind: White c4 + e4 without d-pawn vs Black d6 without c/e pawns
  if (
    hasPawnAt(white, 2, 4) &&
    hasPawnAt(white, 4, 4) &&
    !hasAnyPawnOnFile(white, 3) &&
    hasPawnAt(black, 3, 6) &&
    !hasAnyPawnOnFile(black, 2) &&
    !hasAnyPawnOnFile(black, 4)
  ) {
    return make(
      'maroczy_bind',
      'Maróczy Bind',
      'Maróczy-binding',
      'White clamps d5; Black seeks ...b5 or ...d5 breaks.',
      'Wit controleert d5; Zwart zoekt doorbraken met ...b5 of ...d5.'
    );
  }

  // 4. Isolated Queen's Pawn (IQP) on d4 or d5
  const whiteD4Isolated =
    hasPawnAt(white, 3, 4) && !hasAnyPawnOnFile(white, 2) && !hasAnyPawnOnFile(white, 4);
  const blackD5Isolated =
    hasPawnAt(black, 3, 5) && !hasAnyPawnOnFile(black, 2) && !hasAnyPawnOnFile(black, 4);
  if (whiteD4Isolated || blackD5Isolated) {
    return make(
      'iqp',
      'IQP Structure',
      'Geïsoleerde Damepion (IQP)',
      'Active piece play & d4-d5 break vs. blockade & trades.',
      'Actief stukkenspel & d5-doorbraak tegen blokkade & ruilen.'
    );
  }

  // 5. Hanging Pawns (c4+d4 or c5+d5 without b/e pawns)
  const whiteHanging =
    hasPawnAt(white, 2, 4) &&
    hasPawnAt(white, 3, 4) &&
    !hasAnyPawnOnFile(white, 1) &&
    !hasAnyPawnOnFile(white, 4);
  const blackHanging =
    hasPawnAt(black, 2, 5) &&
    hasPawnAt(black, 3, 5) &&
    !hasAnyPawnOnFile(black, 1) &&
    !hasAnyPawnOnFile(black, 4);
  if (whiteHanging || blackHanging) {
    return make(
      'hanging_pawns',
      'Hanging Pawns',
      'Hangende Pionnen',
      'Central dynamism vs. pawn target pressure.',
      'Dynamiek in het centrum tegen druk op het pionnenpaar.'
    );
  }

  // 6. Carlsbad: QGD Exchange (White d4 without c- or e-pawn vs Black c6/d5 without e-pawn)
  if (
    hasPawnAt(white, 3, 4) &&
    (!hasAnyPawnOnFile(white, 2) || !hasAnyPawnOnFile(white, 4)) &&
    hasPawnAt(black, 2, 6) &&
    hasPawnAt(black, 3, 5) &&
    !hasAnyPawnOnFile(black, 4)
  ) {
    return make(
      'carlsbad',
      'Carlsbad Structure',
      'Carlsbad-structuur',
      'Classic minority attack (b4-b5) vs. kingside play.',
      'Klassieke minderheidsaanval (b4-b5) tegen koningsvleugelspel.'
    );
  }

  // 7. Slav / Caro-Kann Wall: Black c6 + d5 vs White e4 or d4
  if (hasPawnAt(black, 2, 6) && hasPawnAt(black, 3, 5) && hasPawnAt(white, 3, 4)) {
    return make(
      'slav_caro_wall',
      'Slav / Caro Wall',
      'Slavisch / Caro-muur',
      'Solid d5 fortress; Black prepares ...e5 or ...c5 breaks.',
      'Solide d5-stelling; Zwart bereidt ...e5 of ...c5 voor.'
    );
  }

  // 8. Symmetric e-file/d-file starting balance
  if (
    hasPawnAt(white, 4, 4) &&
    hasPawnAt(black, 4, 5) &&
    hasPawnAt(white, 3, 2) &&
    hasPawnAt(black, 3, 7)
  ) {
    return make(
      'symmetric',
      'Symmetric Center',
      'Symmetrisch Centrum',
      'Piece development and central tension decide the initiative.',
      'Stukkenontwikkeling en centrale spanning bepalen het initiatief.'
    );
  }

  return null;
}
