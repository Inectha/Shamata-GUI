import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parseShamataCapabilities,
  parseShamataStudioJson,
} from '../../../electron/uciManager';
import { HELP_MANUAL_CHAPTERS } from '../helpContent';
import { SHAMATA_PROFILES } from '../shamataProfiles';
import {
  buildOfflineTablebaseFallback,
  parseLichessTablebaseResponse,
} from '../tablebase';

const ROOT_SRC = path.resolve(__dirname, '..', '..');
const ROOT_ELECTRON = path.resolve(ROOT_SRC, '..', 'electron');

describe('v2.3.2 — Shamata NNUE 1.0.0 Contract, Tablebase DTZ, Audio Retry & Plain-Language Guards', () => {
  it('parses info string Shamata Capabilities handshake correctly', () => {
    const cap = parseShamataCapabilities(
      'info string Shamata Capabilities schema_version=2 eval_net=gen13-v2-58m simd=avx2 chess960=true'
    );
    expect(cap).toEqual({
      schemaVersion: 2,
      evalNet: 'gen13-v2-58m',
      simd: 'avx2',
      chess960: true,
    });

    expect(parseShamataCapabilities('info depth 10 score cp 12')).toBeNull();
    expect(parseShamataCapabilities('info string unrelated message')).toBeNull();
  });

  it('parses SHAMATA_JSON v1 and v2 payloads backward-compatibly', () => {
    const v1Line =
      'info string SHAMATA_JSON {"depth":12,"engine_move":"e2e4","human_move":"e2e4","sharpness":42,"obj_wdl":[450,400,150],"human_wdl":[430,410,160],"candidates":[{"move":"e2e4","obj_cp":30,"human_cp":28,"risk":10,"fragility":20,"opp_gap":15,"pv":["e2e4","e7e5"]}]}';
    const v1 = parseShamataStudioJson(v1Line);
    expect(v1).not.toBeNull();
    expect(v1!.schema_version).toBeUndefined();
    expect(v1!.candidates[0].move).toBe('e2e4');
    expect(v1!.sharpness).toBe(42);

    const v2Line =
      'info string SHAMATA_JSON {"schema_version":2,"depth":16,"seldepth":24,"nodes":1250000,"nps":980000,"time_ms":1275,"engine_move":"d2d4","human_move":"e2e4","sharpness":68,"sharpness_tier":"sharp","obj_wdl":[520,330,150],"human_wdl":[490,340,170],"limit_strength":true,"elo":1900,"sparring_focus":"TestTactics","threat_move":"g4g5","piece_eval":[{"sq":"e4","color":"w","piece":"N","delta_cp":418}],"candidates":[{"move":"d2d4","obj_cp":45,"human_cp":40,"risk":22,"risk_tier":"moderate","tension_cp":35,"theme":"central_break","fragility":18,"opp_gap":25,"depth":16,"pv":["d2d4","d7d5"]}]}';
    const v2 = parseShamataStudioJson(v2Line);
    expect(v2).not.toBeNull();
    expect(v2!.schema_version).toBe(2);
    expect(v2!.seldepth).toBe(24);
    expect(v2!.nodes).toBe(1250000);
    expect(v2!.nps).toBe(980000);
    expect(v2!.time_ms).toBe(1275);
    expect(v2!.sharpness_tier).toBe('sharp');
    expect(v2!.limit_strength).toBe(true);
    expect(v2!.elo).toBe(1900);
    expect(v2!.sparring_focus).toBe('TestTactics');
    expect(v2!.threat_move).toBe('g4g5');
    expect(v2!.piece_eval).toEqual([{ sq: 'e4', color: 'w', piece: 'N', delta_cp: 418 }]);
    expect(v2!.candidates[0].risk_tier).toBe('moderate');
    expect(v2!.candidates[0].tension_cp).toBe(35);
    expect(v2!.candidates[0].theme).toBe('central_break');
    expect(v2!.candidates[0].depth).toBe(16);
  });

  it('guards embedded EvalFile, accepts both MoveOverhead spellings, and includes DynamicContempt/HumanPacing profiles', () => {
    const uciSrc = fs.readFileSync(path.join(ROOT_ELECTRON, 'uciManager.ts'), 'utf8');
    expect(uciSrc).toContain('resolveBundledNnueEvalFile');
    expect(uciSrc).toContain('evalFileDefaultIsEmbedded');
    expect(uciSrc).toContain("this.supportedOptions.has('moveoverhead')");
    expect(uciSrc).toContain("this.supportedOptions.has('move overhead')");
    expect(uciSrc).toContain('parseShamataCapabilities');

    const sparring = SHAMATA_PROFILES.find((p) => p.id === 'sparring')!;
    const tournament = SHAMATA_PROFILES.find((p) => p.id === 'tournament')!;
    const studio = SHAMATA_PROFILES.find((p) => p.id === 'studio')!;
    expect(sparring.patch.customOptions.DynamicContempt).toBe(0);
    expect(sparring.patch.customOptions.HumanPacing).toBe(true);
    expect(tournament.patch.customOptions.DynamicContempt).toBe(0);
    expect(tournament.patch.customOptions.HumanPacing).toBe(false);
    expect(studio.patch.customOptions.DynamicContempt).toBe(0);
    expect(studio.patch.customOptions.HumanPacing).toBe(false);
  });

  it('applies exact 50-move halfmoveClock + |dtz| > 100 rule and softens offline 400..599cp fallback', () => {
    // halfmove clock 90 + dtz 15 = 105 > 100 -> cursed-win
    const cursed = parseLichessTablebaseResponse(
      '8/8/8/8/8/8/R6k/K7 w - - 90 60',
      {
        category: 'win',
        dtz: 15,
        dtm: 25,
        moves: [
          {
            uci: 'a1a2',
            san: 'Ka2',
            category: 'loss',
            dtz: -14,
            dtm: -24,
            zeroing: false,
          },
        ],
      }
    );
    expect(cursed.category).toBe('cursed-win');

    // halfmove clock 10 + dtz 15 = 25 <= 100 -> stays win
    const crisp = parseLichessTablebaseResponse(
      '8/8/8/8/8/8/R6k/K7 w - - 10 60',
      {
        category: 'win',
        dtz: 15,
        dtm: 25,
        moves: [],
      }
    );
    expect(crisp.category).toBe('win');

    // Offline heuristic fallback at 450cp -> softened 'maybe-win' with isHeuristicFallback: true
    const legalEndgameFen = '7k/8/8/8/8/8/R7/K7 w - - 0 40';
    const mid = buildOfflineTablebaseFallback(legalEndgameFen, [
      { uciMove: 'a2a3', scoreCp: 450, scoreMate: null, pvUci: ['a2a3'] },
    ]);
    expect(mid).not.toBeNull();
    expect(mid!.isHeuristicFallback).toBe(true);
    expect(mid!.category).toBe('maybe-win');

    const decisive = buildOfflineTablebaseFallback(legalEndgameFen, [
      { uciMove: 'a2a3', scoreCp: 700, scoreMate: null, pvUci: ['a2a3'] },
    ]);
    expect(decisive).not.toBeNull();
    expect(decisive!.isHeuristicFallback).toBe(true);
    expect(decisive!.category).toBe('win');
  });

  it('clears failed audio decode promises in soundEffects.ts and decouples pointercancel in ChessBoardPanel.tsx', () => {
    const soundSrc = fs.readFileSync(path.join(ROOT_SRC, 'core', 'soundEffects.ts'), 'utf8');
    expect(soundSrc).toContain('decodingPromises.delete(key)');

    const boardSrc = fs.readFileSync(path.join(ROOT_SRC, 'components', 'ChessBoardPanel.tsx'), 'utf8');
    expect(boardSrc).toContain('handlePointerCancel');
  });

  it('keeps WelcomeModal and beginner Help chapters free of internal code identifiers and stale engine strings', () => {
    const welcomeSrc = fs.readFileSync(path.join(ROOT_SRC, 'components', 'WelcomeModal.tsx'), 'utf8');
    const bannedInWelcome = ['FSRS-6', 'SHDB v3', 'SPRT', 'ObjWDL', '0.2.1', 'gen11_c768'];
    for (const term of bannedInWelcome) {
      expect(welcomeSrc, `WelcomeModal should not expose jargon "${term}"`).not.toContain(term);
    }

    const bannedInBeginner = [
      'gen11_c768',
      'Shamata NNUE 0.2.1',
      'UnifiedInsightPanel',
      'extraBottomBarHeight',
      'AFK_CAP_MS',
      '!isTrivialOnePlyHangingDrop',
      '[data-eval-bar]',
    ];
    for (const lang of ['en', 'nl'] as const) {
      for (const ch of HELP_MANUAL_CHAPTERS[lang]) {
        for (const blk of ch.blocks) {
          if ((blk.audience ?? 'beginner') !== 'beginner') continue;
          const serialized = JSON.stringify(blk);
          for (const term of bannedInBeginner) {
            expect(serialized, `Beginner Help (${lang}/${ch.id}) leaked "${term}"`).not.toContain(term);
          }
        }
      }
    }
  });
});
