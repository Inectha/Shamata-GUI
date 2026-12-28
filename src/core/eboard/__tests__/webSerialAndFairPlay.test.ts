import { describe, expect, it } from 'vitest';
import {
  ChessLinkFrameReassembler,
  computeChessLinkXorBlock,
  encodeOddParityAscii,
  stripOddParity,
} from '../adapters/chesslinkSerialAdapter';
import {
  DGT_MSG_BOARD_DUMP,
  DGT_MSG_FIELD_UPDATE,
  DgtSerialStreamParser,
} from '../adapters/dgtSerialAdapter';
import {
  computeFairPlayKillswitch,
  validateBoardPlayEligibility,
} from '../fairPlayGuard';
import { isCpuInstructionCrash } from '../../../../electron/uci/uciParsers';

describe('v2.5.0 — Clean-Room WebSerial Adapters, Fair-Play Killswitch & SIGILL Guard', () => {
  it('reassembles Millennium ChessLink odd-parity frames across arbitrary chunk splits & rejects bad XOR', () => {
    const board64 = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
    const body = `s${board64}`;
    const validFrame = `${body}${computeChessLinkXorBlock(body)}`;
    const bytes = encodeOddParityAscii(validFrame);

    // Every transmitted byte has odd parity bit count
    for (const b of bytes) {
      let ones = 0;
      for (let i = 0; i < 8; i++) if ((b >> i) & 1) ones++;
      expect(ones % 2).toBe(1);
    }
    expect(String.fromCharCode(stripOddParity(bytes[0]))).toBe('s');

    const parser = new ChessLinkFrameReassembler();
    expect(parser.pushBytes(bytes.slice(0, 17))).toHaveLength(0);
    expect(parser.pushBytes(bytes.slice(17, 45))).toHaveLength(0);
    const out = parser.pushBytes(bytes.slice(45));
    expect(out).toHaveLength(1);
    expect(out[0].boardMap?.e2).toBe('P');
    expect(out[0].boardMap?.e8).toBe('k');

    // Corrupt XOR checksum must emit PROTOCOL_PARSE_ERROR
    const badBytes = encodeOddParityAscii(`${body}00`);
    const badOut = parser.pushBytes(badBytes);
    expect(badOut[0].error).toBe('PROTOCOL_PARSE_ERROR');
  });

  it('parses DGT Direct Serial 0x86 board dump & 0x8E field update across split chunks', () => {
    const parser = new DgtSerialStreamParser();
    const dump = new Uint8Array(67);
    dump[0] = DGT_MSG_BOARD_DUMP;
    dump[1] = 0x00;
    dump[2] = 67;
    dump[3 + 0] = 0x08; // black rook a8
    dump[3 + 63] = 0x02; // white rook h1

    expect(parser.pushBytes(dump.slice(0, 20))).toHaveLength(0);
    const res = parser.pushBytes(dump.slice(20));
    expect(res).toHaveLength(1);
    expect(res[0].kind).toBe('board_dump');
    if (res[0].kind === 'board_dump') {
      expect(res[0].boardMap.a8).toBe('r');
      expect(res[0].boardMap.h1).toBe('R');
    }

    const delta = new Uint8Array([DGT_MSG_FIELD_UPDATE, 0x00, 5, 36, 0x01]); // e4 -> white pawn
    const upd = parser.pushBytes(delta);
    expect(upd[0]).toEqual({ kind: 'field_update', square: 'e4', piece: 'P' });
  });

  it('enforces board:play vs bot:play scope separation, Rapid/Classical filter, and fail-closed killswitch', () => {
    expect(
      validateBoardPlayEligibility({
        tokenScopes: ['bot:play'],
        clockLimitSec: 900,
        clockIncrementSec: 10,
      }).ok
    ).toBe(false);

    expect(
      validateBoardPlayEligibility({
        tokenScopes: ['board:play'],
        clockLimitSec: 180,
        clockIncrementSec: 2,
      }).ok
    ).toBe(false);

    expect(
      validateBoardPlayEligibility({
        tokenScopes: ['board:play'],
        clockLimitSec: 600,
        clockIncrementSec: 5,
      }).ok
    ).toBe(true);

    const locked = computeFairPlayKillswitch(true);
    expect(locked.blockAllEngines).toBe(true);
    expect(locked.blockEvalBar).toBe(true);
    expect(locked.blockArrows).toBe(true);
    expect(locked.allowedLedIntents).not.toContain('eval');
    expect(locked.allowedLedIntents).not.toContain('hint');
  });

  it('detects SIGILL and Windows 0xC000001D illegal-instruction crashes', () => {
    expect(isCpuInstructionCrash(null, 'SIGILL')).toBe(true);
    expect(isCpuInstructionCrash(0xc000001d, null)).toBe(true);
    expect(isCpuInstructionCrash(-1073741795, null)).toBe(true);
    expect(isCpuInstructionCrash(0, null)).toBe(false);
  });
});
