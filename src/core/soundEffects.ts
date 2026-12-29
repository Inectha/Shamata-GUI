/**
 * Studio Chess Sound Engine using real recorded wooden Staunton piece audio samples (.ogg),
 * decoded into Web Audio API buffers for zero-latency studio playback.
 */
import captureAudioUri from '../assets/sounds/Capture.ogg?inline';
import confirmAudioUri from '../assets/sounds/Confirmation.ogg?inline';
import errorAudioUri from '../assets/sounds/Error.ogg?inline';
import notifyAudioUri from '../assets/sounds/GenericNotify.ogg?inline';
import moveAudioUri from '../assets/sounds/Move.ogg?inline';

export type ChessSoundKind =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'gameEnd'
  | 'illegal';

export type EBoardSoundCue = 'eboardLift' | 'eboardMove' | 'eboardSync' | 'eboardDesync';

type SampleKey = 'move' | 'capture' | 'confirm' | 'notify' | 'error';

const SAMPLE_URIS: Record<SampleKey, string> = {
  move: moveAudioUri,
  capture: captureAudioUri,
  confirm: confirmAudioUri,
  notify: notifyAudioUri,
  error: errorAudioUri,
};

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let masterVolume = 1.0;
const decodedBuffers = new Map<SampleKey, AudioBuffer>();
const decodingPromises = new Map<SampleKey, Promise<AudioBuffer | null>>();

export function setMasterSoundVolume(volume: number): void {
  masterVolume = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1.0;
  if (masterGain && audioCtx) {
    try {
      masterGain.gain.setValueAtTime(masterVolume, audioCtx.currentTime);
    } catch {
      // Ignore Web Audio errors in headless environments
    }
  }
}

export function getMasterSoundVolume(): number {
  return masterVolume;
}

function getMasterDestination(ctx: AudioContext): AudioNode {
  if (!masterGain || masterGain.context !== ctx) {
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(masterVolume, ctx.currentTime);
    masterGain.connect(ctx.destination);
  }
  return masterGain;
}

function getAudioContext(allowResume = true): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
    masterGain = null;
  }
  if (allowResume && audioCtx.state === 'suspended') {
    try {
      const resumeResult = audioCtx.resume();
      if (resumeResult && typeof resumeResult.catch === 'function') {
        resumeResult.catch(() => {});
      }
    } catch {
      // Ignore autoplay or headless resume errors
    }
  }
  return audioCtx;
}

function dataUriToArrayBuffer(uri: string): ArrayBuffer | null {
  const commaIdx = uri.indexOf(',');
  if (commaIdx < 0) return null;
  const b64 = uri.slice(commaIdx + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

async function ensureSampleBuffer(
  ctx: AudioContext,
  key: SampleKey
): Promise<AudioBuffer | null> {
  const cached = decodedBuffers.get(key);
  if (cached) return cached;

  const existing = decodingPromises.get(key);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const uri = SAMPLE_URIS[key];
      let arrayBuf: ArrayBuffer | null = null;
      if (uri.startsWith('data:')) {
        arrayBuf = dataUriToArrayBuffer(uri);
      } else {
        const resp = await fetch(uri);
        arrayBuf = await resp.arrayBuffer();
      }
      if (!arrayBuf) {
        decodingPromises.delete(key);
        return null;
      }
      const decoded = await ctx.decodeAudioData(arrayBuf);
      decodedBuffers.set(key, decoded);
      return decoded;
    } catch {
      decodingPromises.delete(key);
      return null;
    }
  })();

  decodingPromises.set(key, promise);
  return promise;
}

function playDecodedSample(
  ctx: AudioContext,
  key: SampleKey,
  offsetSec = 0,
  volume = 0.85,
  pitchVariance = 0
): void {
  const startNode = (buf: AudioBuffer) => {
    const startPlayback = () => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      // Subtle ±3% playbackRate variation keeps consecutive wooden moves feeling organic
      if (pitchVariance > 0) {
        src.playbackRate.value = 1 + (Math.random() * 2 - 1) * pitchVariance;
      }
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, ctx.currentTime + offsetSec);
      src.connect(gain);
      gain.connect(getMasterDestination(ctx));
      src.start(ctx.currentTime + offsetSec);
    };
    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(startPlayback)
        .catch(() => {});
      return;
    }
    startPlayback();
  };

  const cached = decodedBuffers.get(key);
  if (cached) {
    startNode(cached);
    return;
  }

  // First-time decode & play
  void ensureSampleBuffer(ctx, key).then((buf) => {
    if (!buf) {
      // Fallback to HTMLAudioElement if Web Audio decode fails
      try {
        const audio = new Audio(SAMPLE_URIS[key]);
        audio.volume = Math.max(0, Math.min(1, volume * masterVolume));
        if (offsetSec > 0) {
          setTimeout(() => void audio.play().catch(() => {}), offsetSec * 1000);
        } else {
          void audio.play().catch(() => {});
        }
      } catch {
        // Ignore in headless environments
      }
      return;
    }
    startNode(buf);
  });
}

// Pre-warm all 5 wooden chess samples on module load in browser (without premature resume on PipeWire/macOS)
if (typeof window !== 'undefined') {
  const warm = () => {
    const ctx = getAudioContext(false);
    if (!ctx) return;
    (['move', 'capture', 'confirm', 'notify', 'error'] as SampleKey[]).forEach((k) => {
      void ensureSampleBuffer(ctx, k);
    });
  };
  setTimeout(warm, 150);
}

export function playChessSound(kind: ChessSoundKind, enabled: boolean): void {
  if (!enabled || masterVolume <= 0) return;
  const ctx = getAudioContext(true);
  if (!ctx) return;

  try {
    switch (kind) {
      case 'move':
        playDecodedSample(ctx, 'move', 0, 0.88, 0.03);
        break;
      case 'capture':
        playDecodedSample(ctx, 'capture', 0, 0.92, 0.025);
        break;
      case 'castle':
        playDecodedSample(ctx, 'move', 0, 0.85, 0.02);
        playDecodedSample(ctx, 'move', 0.095, 0.82, 0.02);
        break;
      case 'check':
        playDecodedSample(ctx, 'move', 0, 0.9, 0.02);
        playDecodedSample(ctx, 'notify', 0.04, 0.34, 0);
        break;
      case 'promote':
        playDecodedSample(ctx, 'move', 0, 0.86, 0.02);
        playDecodedSample(ctx, 'confirm', 0.055, 0.45, 0);
        break;
      case 'gameEnd':
        playDecodedSample(ctx, 'confirm', 0, 0.72, 0);
        break;
      case 'illegal':
        playDecodedSample(ctx, 'error', 0, 0.55, 0);
        break;
    }
  } catch {
    // Ignore Web Audio errors in headless environments
  }
}

function playOscillatorTone(
  ctx: AudioContext,
  opts: {
    type: OscillatorType;
    startFreq: number;
    endFreq: number;
    startOffsetSec: number;
    durationSec: number;
    peakGain: number;
  }
): void {
  const startAt = ctx.currentTime + opts.startOffsetSec;
  const endAt = startAt + opts.durationSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.startFreq, startAt);
  if (opts.endFreq !== opts.startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), endAt);
  }
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, opts.peakGain), startAt + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, endAt);
  osc.connect(gain);
  gain.connect(getMasterDestination(ctx));
  osc.start(startAt);
  osc.stop(endAt + 0.01);
}

/**
 * Clean Web Audio oscillator cues for E-Board hardware/simulator feedback
 * (lift/move confirmation, physical sync achieved, and gentle non-startling desync alert).
 */
export function playEBoardCue(cue: EBoardSoundCue, enabled: boolean): void {
  if (!enabled || masterVolume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (cue) {
      case 'eboardLift':
      case 'eboardMove':
        playOscillatorTone(ctx, {
          type: 'sine',
          startFreq: 320,
          endFreq: 440,
          startOffsetSec: 0,
          durationSec: 0.055,
          peakGain: 0.11,
        });
        break;
      case 'eboardSync':
        playOscillatorTone(ctx, {
          type: 'sine',
          startFreq: 523.25,
          endFreq: 523.25,
          startOffsetSec: 0,
          durationSec: 0.065,
          peakGain: 0.14,
        });
        playOscillatorTone(ctx, {
          type: 'sine',
          startFreq: 659.25,
          endFreq: 659.25,
          startOffsetSec: 0.065,
          durationSec: 0.09,
          peakGain: 0.14,
        });
        break;
      case 'eboardDesync':
        playOscillatorTone(ctx, {
          type: 'triangle',
          startFreq: 290,
          endFreq: 220,
          startOffsetSec: 0,
          durationSec: 0.11,
          peakGain: 0.15,
        });
        break;
    }
  } catch {
    // Ignore Web Audio errors in headless environments
  }
}
