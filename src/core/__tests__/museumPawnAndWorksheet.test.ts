import { describe, expect, it } from 'vitest';
import { buildCoachWorksheetHtml } from '../coachWorksheetExport';
import { addMoveToTree, createEmptyGameTree } from '../gameTree';
import { getMuseumCardAltText, getMuseumCardPrompt } from '../museumCardExport';
import { classifyPawnStructure } from '../pawnStructureCluster';

describe('v2.5.0 — Pawn Structure Clustering, Museumdruk Card & Spoiler-Free Coach Worksheet', () => {
  it('classifies canonical pawn structures accurately (IQP, Maróczy, French, KID, Carlsbad)', () => {
    expect(
      classifyPawnStructure('r2q1rk1/pp2bppp/2n1pn2/8/3P4/2N2N2/PP2BPPP/R2Q1RK1 w - - 0 10', 'en')?.id
    ).toBe('iqp');
    expect(
      classifyPawnStructure('r1bq1rk1/ppp1npbp/3p2p1/3Pp3/2P1P3/2N2N2/PP2BPPP/R1BQ1RK1 b - - 0 9', 'nl')?.id
    ).toBe('kid_chain');
    expect(
      classifyPawnStructure('rnbqkbnr/ppp2ppp/4p3/3pP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 3', 'en')?.id
    ).toBe('french_chain');
    expect(
      classifyPawnStructure('rnbqk2r/pp2bppp/3p1n2/8/2P1P3/2N5/PP3PPP/R1BQKB1R w KQkq - 0 8', 'en')?.id
    ).toBe('maroczy_bind');
    expect(
      classifyPawnStructure('r1bqk2r/pp2bppp/2p2n2/3p4/3P4/2P2N2/PP2BPPP/R1BQ1RK1 w kq - 0 8', 'en')?.id
    ).toBe('carlsbad');
    // Classic QGD Exchange Carlsbad (White open c-file, Black open e-file)
    expect(
      classifyPawnStructure('r1bq1rk1/pp2bppp/2p2n2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 8', 'en')?.id
    ).toBe('carlsbad');
  });

  it('builds Spoiler-Free Coach Worksheet with zero eval/best-move spoilers on student page and solutions in Answer Key', () => {
    let tree = createEmptyGameTree(undefined, { White: 'Alice', Black: 'Bob' });
    for (const [from, to] of [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['g1', 'f3'],
      ['b8', 'c6'],
      ['f1', 'b5'],
      ['a7', 'a6'],
      ['b5', 'a4'],
      ['g8', 'f6'],
    ] as const) {
      const next = addMoveToTree(tree, from, to);
      if (next) tree = next;
    }

    const html = buildCoachWorksheetHtml(tree, 'nl');
    const [studentSheet, answerKey] = html.split('<section class="ws-key">');
    expect(studentSheet).toContain('Spoilervrij Werkblad');
    const visibleStudentText = studentSheet.replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
    expect(visibleStudentText).not.toMatch(/\+\d+\.\d{2}|-\d+\.\d{2}/);
    expect(answerKey).toContain('Antwoordenblad');
    expect(answerKey).toContain('Beter alternatief');
    // Must use crisp vector SVG pieces (zero OS Unicode glyphs)
    expect(studentSheet).toContain('<svg');
    expect(html).not.toMatch(/[\u2654-\u265F]/);
  });

  it('formats Museumdruk card prompt and alt text cleanly in EN & NL', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(getMuseumCardPrompt(startFen, 'en')).toBe('What would you play as White?');
    expect(getMuseumCardPrompt(startFen, 'nl')).toBe('Wat speel jij met Wit?');
    expect(
      getMuseumCardAltText({
        fen: startFen,
        lang: 'en',
        whiteName: 'Kasparov',
        blackName: 'Topalov',
      })
    ).toContain('Kasparov vs Topalov');
  });
});
