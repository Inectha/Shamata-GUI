import * as fs from 'fs';
import * as path from 'path';

export interface UciOptionDescriptor {
  name: string;
  type: 'check' | 'spin' | 'combo' | 'string' | 'button';
  defaultValue?: string | number | boolean;
  min?: number;
  max?: number;
  vars?: string[];
}

export interface ShamataCapabilities {
  schemaVersion: number;
  evalNet?: string;
  simd?: string;
  chess960?: boolean;
}

/** Detects AVX2/SIMD illegal instruction crashes (SIGILL / Windows 0xC000001D). */
export function isCpuInstructionCrash(
  exitCode: number | null | undefined,
  signal: string | null | undefined
): boolean {
  if (signal === 'SIGILL') return true;
  return exitCode === 0xc000001d || exitCode === -1073741795;
}

/** Detects X-FEN file-letter castling rights (A-H / a-h) indicating a Chess960 position. */
export function isChess960Fen(fen: string): boolean {
  const parts = (fen || '').trim().split(/\s+/);
  return parts.length >= 3 && /[A-Ha-h]/.test(parts[2]);
}

export type ShamataSharpnessTier = 'calm' | 'balanced' | 'sharp' | 'critical';
export type ShamataRiskTier = 'solid' | 'moderate' | 'risky' | 'tightrope';

export interface ShamataPieceEval {
  sq: string;
  color: 'w' | 'b';
  piece: string;
  delta_cp: number;
}

export interface ProbedUciEngine {
  ok: boolean;
  path: string;
  detectedName?: string;
  detectedAuthor?: string;
  options: UciOptionDescriptor[];
  capabilities?: ShamataCapabilities;
  error?: string;
}

export interface EngineConfig {
  id: string;
  name: string;
  path: string;
  enabled: boolean;
  color: string;
  threads: number;
  hash: number;
  multiPv: number;
  syzygyPath?: string;
  customOptions?: Record<string, string | number | boolean>;
}

export interface PvLine {
  multipv: number;
  depth: number;
  seldepth?: number;
  scoreCp: number | null;
  scoreMate: number | null;
  wdl?: [number, number, number];
  nodes: number;
  nps: number;
  tbhits?: number;
  timeMs: number;
  uciMoves: string[];
}

export interface ShamataStudioCandidate {
  move: string;
  depth?: number;
  obj_cp: number;
  practical_cp: number;
  risk: number;
  risk_tier?: ShamataRiskTier;
  fragility?: number;
  volatility_cp?: number;
  depth_jump: number;
  own_gap?: number;
  opp_gap: number;
  tension_cp?: number;
  root_nodes?: number;
  computer_move: boolean;
  trades_queen?: boolean;
  theme?: string;
  pv?: string[];
  reason?: string;
}

export interface ShamataStudioReport {
  schema_version?: number;
  live?: boolean;
  depth?: number;
  seldepth?: number;
  nodes?: number;
  nps?: number;
  time_ms?: number;
  sharpness: number;
  sharpness_label: string;
  sharpness_tier?: ShamataSharpnessTier;
  obj_wdl: [number, number, number];
  human_wdl: [number, number, number];
  engine_move: string;
  human_move: string;
  human_mode?: boolean;
  style?: string;
  time_pressure?: number;
  limit_strength?: boolean;
  elo?: number;
  sparring_focus?: string;
  eval_net?: string;
  tb_hit?: boolean;
  move_budget_ms?: number;
  ponder_hit?: boolean;
  threat_move?: string | null;
  piece_eval?: ShamataPieceEval[];
  tension_cp?: number;
  theme?: string;
  headline?: string;
  candidates: ShamataStudioCandidate[];
}

export interface EngineLiveState {
  engineId: string;
  name: string;
  color: string;
  status: 'idle' | 'starting' | 'ready' | 'analyzing' | 'error';
  error?: string;
  fen: string;
  isThreatSearch?: boolean;
  depth: number;
  nodes: number;
  nps: number;
  hashfull?: number;
  lines: PvLine[];
  detectedName?: string;
  detectedAuthor?: string;
  capabilities?: ShamataCapabilities;
  studioReport?: ShamataStudioReport | null;
  infoStrings?: string[];
}

export interface DiscoveredEngine {
  name: string;
  path: string;
}

export interface BatchEvalRequestItem {
  nodeId: string;
  fen: string;
}

export interface BatchEvalResultItem {
  nodeId: string;
  fen: string;
  scoreCp: number | null;
  scoreMate: number | null;
  bestMoveUci: string | null;
  wdl?: [number, number, number];
  pvUci?: string[];
  secondBestCp?: number | null;
  secondBestMate?: number | null;
  secondBestMoveUci?: string | null;
}

export const SHAMATA_JSON_PREFIX = 'info string SHAMATA_JSON ';
export const SHAMATA_CAPABILITIES_PREFIX = 'info string Shamata Capabilities ';

export function parseShamataCapabilities(line: string): ShamataCapabilities | null {
  if (!line.startsWith(SHAMATA_CAPABILITIES_PREFIX)) return null;
  const raw = line.slice(SHAMATA_CAPABILITIES_PREFIX.length).trim();
  if (!raw) return null;
  const kv = new Map<string, string>();
  for (const token of raw.split(/\s+/)) {
    const eq = token.indexOf('=');
    if (eq > 0) {
      kv.set(token.slice(0, eq).toLowerCase(), token.slice(eq + 1));
    }
  }
  const schemaNum = Number(kv.get('schema_version') ?? 1);
  return {
    schemaVersion: Number.isFinite(schemaNum) && schemaNum > 0 ? Math.round(schemaNum) : 1,
    evalNet: kv.get('eval_net') || undefined,
    simd: kv.get('simd') || undefined,
    chess960: kv.has('chess960') ? kv.get('chess960') === 'true' : undefined,
  };
}

export function hasValidCustomEvalFile(
  customOptions?: Record<string, string | number | boolean>
): boolean {
  if (!customOptions) return false;
  for (const [k, v] of Object.entries(customOptions)) {
    if (k.toLowerCase() === 'evalfile' && typeof v === 'string') {
      const trimmed = v.trim();
      if (trimmed && trimmed !== '<embedded>' && fs.existsSync(trimmed)) {
        return true;
      }
    }
  }
  return false;
}

export function parseShamataStudioJson(line: string): ShamataStudioReport | null {
  if (!line.startsWith(SHAMATA_JSON_PREFIX)) return null;
  const raw = line.slice(SHAMATA_JSON_PREFIX.length).trim();
  if (!raw.startsWith('{')) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ShamataStudioReport>;
    if (
      typeof parsed.sharpness !== 'number' ||
      !Array.isArray(parsed.obj_wdl) ||
      !Array.isArray(parsed.human_wdl)
    ) {
      return null;
    }
    const validSharpTiers = new Set(['calm', 'balanced', 'sharp', 'critical']);
    const validRiskTiers = new Set(['solid', 'manageable', 'moderate', 'risky', 'tightrope']);
    const parsedSharpTier =
      typeof parsed.sharpness_tier === 'string' && validSharpTiers.has(parsed.sharpness_tier)
        ? (parsed.sharpness_tier as ShamataSharpnessTier)
        : undefined;
    return {
      schema_version:
        typeof parsed.schema_version === 'number' && Number.isFinite(parsed.schema_version)
          ? parsed.schema_version
          : undefined,
      live: Boolean(parsed.live),
      depth: typeof parsed.depth === 'number' ? parsed.depth : undefined,
      seldepth:
        typeof parsed.seldepth === 'number' && Number.isFinite(parsed.seldepth)
          ? parsed.seldepth
          : undefined,
      nodes:
        typeof parsed.nodes === 'number' && Number.isFinite(parsed.nodes)
          ? parsed.nodes
          : undefined,
      nps:
        typeof parsed.nps === 'number' && Number.isFinite(parsed.nps) ? parsed.nps : undefined,
      time_ms:
        typeof parsed.time_ms === 'number' && Number.isFinite(parsed.time_ms)
          ? parsed.time_ms
          : undefined,
      sharpness: Math.max(0, Math.min(100, Math.round(parsed.sharpness))),
      sharpness_label: String(parsed.sharpness_label || 'Balanced'),
      sharpness_tier: parsedSharpTier,
      obj_wdl: [
        Number(parsed.obj_wdl[0] ?? 0),
        Number(parsed.obj_wdl[1] ?? 0),
        Number(parsed.obj_wdl[2] ?? 0),
      ],
      human_wdl: [
        Number(parsed.human_wdl[0] ?? 0),
        Number(parsed.human_wdl[1] ?? 0),
        Number(parsed.human_wdl[2] ?? 0),
      ],
      engine_move: String(parsed.engine_move || ''),
      human_move: String(parsed.human_move || ''),
      human_mode: typeof parsed.human_mode === 'boolean' ? parsed.human_mode : undefined,
      style: parsed.style ? String(parsed.style) : undefined,
      time_pressure: typeof parsed.time_pressure === 'number' ? parsed.time_pressure : undefined,
      limit_strength:
        typeof parsed.limit_strength === 'boolean' ? parsed.limit_strength : undefined,
      elo:
        typeof parsed.elo === 'number' && Number.isFinite(parsed.elo) ? parsed.elo : undefined,
      sparring_focus:
        typeof parsed.sparring_focus === 'string' && parsed.sparring_focus.length > 0
          ? parsed.sparring_focus
          : undefined,
      eval_net: parsed.eval_net ? String(parsed.eval_net) : undefined,
      tb_hit: typeof parsed.tb_hit === 'boolean' ? parsed.tb_hit : undefined,
      move_budget_ms:
        typeof parsed.move_budget_ms === 'number' && Number.isFinite(parsed.move_budget_ms)
          ? parsed.move_budget_ms
          : undefined,
      ponder_hit: typeof parsed.ponder_hit === 'boolean' ? parsed.ponder_hit : undefined,
      threat_move:
        parsed.threat_move === null
          ? null
          : typeof parsed.threat_move === 'string' && parsed.threat_move.length >= 4
            ? parsed.threat_move
            : undefined,
      piece_eval: Array.isArray(parsed.piece_eval)
        ? parsed.piece_eval
            .filter(
              (pe): pe is ShamataPieceEval =>
                Boolean(pe) &&
                typeof pe.sq === 'string' &&
                (pe.color === 'w' || pe.color === 'b') &&
                typeof pe.piece === 'string' &&
                typeof pe.delta_cp === 'number' &&
                Number.isFinite(pe.delta_cp)
            )
            .map((pe) => ({
              sq: pe.sq,
              color: pe.color,
              piece: pe.piece,
              delta_cp: pe.delta_cp,
            }))
        : undefined,
      tension_cp:
        typeof parsed.tension_cp === 'number' && Number.isFinite(parsed.tension_cp)
          ? parsed.tension_cp
          : undefined,
      theme:
        typeof parsed.theme === 'string' && parsed.theme.length > 0
          ? parsed.theme
          : undefined,
      headline:
        typeof parsed.headline === 'string' && parsed.headline.length > 0
          ? parsed.headline
          : undefined,
      candidates: Array.isArray(parsed.candidates)
        ? parsed.candidates.slice(0, 5).map((c) => ({
            move: String(c.move || ''),
            depth:
              typeof c.depth === 'number' && Number.isFinite(c.depth) ? c.depth : undefined,
            obj_cp: Number(c.obj_cp ?? 0),
            practical_cp: Number(c.practical_cp ?? 0),
            risk: Math.max(0, Math.min(100, Number(c.risk ?? 0))),
            risk_tier:
              typeof c.risk_tier === 'string' && validRiskTiers.has(c.risk_tier)
                ? (c.risk_tier as ShamataRiskTier)
                : undefined,
            fragility: typeof c.fragility === 'number' ? Math.max(0, Math.min(100, c.fragility)) : undefined,
            volatility_cp: typeof c.volatility_cp === 'number' ? c.volatility_cp : undefined,
            depth_jump: Number(c.depth_jump ?? 0),
            own_gap: typeof c.own_gap === 'number' ? c.own_gap : undefined,
            opp_gap: Number(c.opp_gap ?? 0),
            tension_cp:
              typeof c.tension_cp === 'number' && Number.isFinite(c.tension_cp)
                ? c.tension_cp
                : undefined,
            root_nodes: typeof c.root_nodes === 'number' ? c.root_nodes : undefined,
            computer_move: Boolean(c.computer_move),
            trades_queen: typeof c.trades_queen === 'boolean' ? c.trades_queen : undefined,
            theme: typeof c.theme === 'string' && c.theme.length > 0 ? c.theme : undefined,
            pv: Array.isArray(c.pv)
              ? c.pv.filter((m): m is string => typeof m === 'string' && m.length > 0)
              : undefined,
            reason: c.reason ? String(c.reason) : undefined,
          }))
        : [],
    };
  } catch {
    return null;
  }
}

export function parseUciInfoLine(
  line: string,
  turn: 'w' | 'b'
): {
  depth?: number;
  seldepth?: number;
  multipv?: number;
  scoreCp?: number | null;
  scoreMate?: number | null;
  isBound?: boolean;
  wdl?: [number, number, number];
  nodes?: number;
  nps?: number;
  tbhits?: number;
  hashfull?: number;
  timeMs?: number;
  uciMoves?: string[];
} | null {
  if (!line.startsWith('info ')) return null;
  if (line.startsWith('info string ')) return null;

  const tokens = line.trim().split(/\s+/);
  let depth: number | undefined;
  let seldepth: number | undefined;
  let multipv: number | undefined;
  let scoreCp: number | null | undefined;
  let scoreMate: number | null | undefined;
  let isBound = false;
  let wdl: [number, number, number] | undefined;
  let nodes: number | undefined;
  let nps: number | undefined;
  let tbhits: number | undefined;
  let hashfull: number | undefined;
  let timeMs: number | undefined;
  let uciMoves: string[] | undefined;

  const sign = turn === 'w' ? 1 : -1;

  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    switch (t) {
      case 'depth':
        depth = Number(tokens[++i]);
        break;
      case 'seldepth':
        seldepth = Number(tokens[++i]);
        break;
      case 'multipv':
        multipv = Number(tokens[++i]);
        break;
      case 'score': {
        const kind = tokens[++i];
        const rawVal = Number(tokens[++i]);
        if (kind === 'cp' && Number.isFinite(rawVal)) {
          scoreCp = rawVal * sign;
          scoreMate = null;
        } else if (kind === 'mate' && Number.isFinite(rawVal)) {
          scoreMate = rawVal * sign;
          scoreCp = null;
        }
        if (tokens[i + 1] === 'lowerbound' || tokens[i + 1] === 'upperbound') {
          isBound = true;
          i += 1;
        }
        break;
      }
      case 'wdl': {
        const w = Number(tokens[++i]);
        const d = Number(tokens[++i]);
        const l = Number(tokens[++i]);
        if (Number.isFinite(w) && Number.isFinite(d) && Number.isFinite(l)) {
          wdl = turn === 'w' ? [w, d, l] : [l, d, w];
        }
        break;
      }
      case 'nodes':
        nodes = Number(tokens[++i]);
        break;
      case 'nps':
        nps = Number(tokens[++i]);
        break;
      case 'tbhits':
        tbhits = Number(tokens[++i]);
        break;
      case 'hashfull':
        hashfull = Number(tokens[++i]);
        break;
      case 'time':
        timeMs = Number(tokens[++i]);
        break;
      case 'pv':
        uciMoves = tokens.slice(i + 1);
        i = tokens.length;
        break;
      default:
        break;
    }
  }

  return {
    depth,
    seldepth,
    multipv,
    scoreCp,
    scoreMate,
    isBound,
    wdl,
    nodes,
    nps,
    tbhits,
    hashfull,
    timeMs,
    uciMoves,
  };
}

export function resolveValidSyzygyPath(rawPath?: string): string | null {
  if (!rawPath || !rawPath.trim()) return null;
  const validDirs = rawPath
    .split(path.delimiter)
    .map((d) => d.trim())
    .filter((d) => Boolean(d) && fs.existsSync(d));
  if (validDirs.length === 0) return null;
  return validDirs.join(path.delimiter);
}

export function resolveEffectivePlaySyzygyPath(
  explicitSyzygyPath: string | undefined,
  enginePath: string,
  configuredEngines: Array<Pick<EngineConfig, 'path' | 'syzygyPath' | 'enabled' | 'name'>>
): string | undefined {
  const trimmedExplicit = typeof explicitSyzygyPath === 'string' ? explicitSyzygyPath.trim() : '';
  if (trimmedExplicit) return trimmedExplicit;

  const normalizedTarget = enginePath ? path.resolve(enginePath).toLowerCase() : '';
  if (normalizedTarget) {
    const byPath = configuredEngines.find(
      (cfg) =>
        Boolean(cfg.path) &&
        path.resolve(cfg.path).toLowerCase() === normalizedTarget &&
        Boolean(cfg.syzygyPath?.trim())
    );
    if (byPath?.syzygyPath?.trim()) return byPath.syzygyPath.trim();
  }

  const enabledFallback = configuredEngines.find(
    (cfg) => cfg.enabled && Boolean(cfg.syzygyPath?.trim())
  );
  if (enabledFallback?.syzygyPath?.trim()) return enabledFallback.syzygyPath.trim();

  const shamataFallback = configuredEngines.find(
    (cfg) => /shamata/i.test(cfg.name || cfg.path || '') && Boolean(cfg.syzygyPath?.trim())
  );
  return shamataFallback?.syzygyPath?.trim() || undefined;
}

export function computeWarmWorkerSyzygyOptionUpdate(
  rawSyzygyPath: string | undefined,
  lastApplied: string | null
): { shouldSendOption: boolean; optionValue: string; nextLastApplied: string | null } {
  const desiredSyzygy = typeof rawSyzygyPath === 'string' ? rawSyzygyPath.trim() : '';
  const validSyz = desiredSyzygy ? resolveValidSyzygyPath(desiredSyzygy) : null;
  if (validSyz) {
    if (lastApplied !== validSyz) {
      return { shouldSendOption: true, optionValue: validSyz, nextLastApplied: validSyz };
    }
    return { shouldSendOption: false, optionValue: validSyz, nextLastApplied: lastApplied };
  }
  if (lastApplied) {
    return { shouldSendOption: true, optionValue: '', nextLastApplied: '' };
  }
  return { shouldSendOption: false, optionValue: '', nextLastApplied: lastApplied };
}

export function prettifyEngineName(fileName: string): string {
  const base = fileName.replace(/\.exe$/i, '');
  const lower = base.toLowerCase();
  if (lower === 'shamata' || lower.startsWith('shamata-') || lower.startsWith('shamata_')) {
    return 'Shamata';
  }
  if (lower.startsWith('stockfish')) {
    return 'Stockfish (x64 NNUE)';
  }
  if (lower === 'lc0' || lower.startsWith('lc0')) {
    return 'Leela Chess Zero (Lc0)';
  }
  return base.replace(/[-_]+/g, ' ');
}

export function parseUciOptionLine(line: string): UciOptionDescriptor | null {
  if (!line.startsWith('option name ')) return null;
  const headerMatch = /^option name (.+?)\s+type\s+(check|spin|combo|string|button)(.*)$/.exec(
    line.trim()
  );
  if (!headerMatch) return null;

  const name = headerMatch[1].trim();
  const type = headerMatch[2] as UciOptionDescriptor['type'];
  const rest = headerMatch[3].trim();

  if (type === 'button') {
    return { name, type };
  }

  if (type === 'check') {
    const defMatch = /\bdefault\s+(true|false)\b/i.exec(rest);
    return {
      name,
      type,
      defaultValue: defMatch ? defMatch[1].toLowerCase() === 'true' : false,
    };
  }

  if (type === 'spin') {
    const defMatch = /\bdefault\s+(-?\d+)/.exec(rest);
    const minMatch = /\bmin\s+(-?\d+)/.exec(rest);
    const maxMatch = /\bmax\s+(-?\d+)/.exec(rest);
    return {
      name,
      type,
      defaultValue: defMatch ? Number(defMatch[1]) : 0,
      min: minMatch ? Number(minMatch[1]) : undefined,
      max: maxMatch ? Number(maxMatch[1]) : undefined,
    };
  }

  if (type === 'string') {
    const defMatch = /\bdefault\s*(.*)$/.exec(rest);
    const rawDef = defMatch ? defMatch[1].trim() : '';
    return {
      name,
      type,
      defaultValue: rawDef === '<empty>' ? '' : rawDef,
    };
  }

  if (type === 'combo') {
    const vars: string[] = [];
    let defaultValue = '';
    const parts = rest.split(/\s+\bvar\b\s+/);
    if (parts.length > 0) {
      const defMatch = /\bdefault\s+(.+)$/.exec(parts[0].trim());
      if (defMatch) defaultValue = defMatch[1].trim();
      for (let i = 1; i < parts.length; i++) {
        const v = parts[i].trim();
        if (v) vars.push(v);
      }
    }
    return {
      name,
      type,
      defaultValue,
      vars,
    };
  }

  return null;
}
