import { useEffect, useRef, useState } from 'react';
import { formatMoveSpeechText } from '../core/eboard/moveSpeech';
import { STORAGE_KEYS } from '../core/storageKeys';
import type { LanguageId, PieceColor } from '../types/chess';

export const MOVE_SPEECH_EVENT = 'shamata:move-speech-changed';

export function getMoveSpeechEnabled(): boolean {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEYS.MOVE_SPEECH_ENABLED) === '1';
  } catch {
    return false;
  }
}

export function setMoveSpeechEnabled(next: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.MOVE_SPEECH_ENABLED, next ? '1' : '0');
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(MOVE_SPEECH_EVENT, { detail: { enabled: next } }));
}

export function toggleMoveSpeechEnabled(): boolean {
  const next = !getMoveSpeechEnabled();
  setMoveSpeechEnabled(next);
  if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  return next;
}

export function useMoveSpeechEnabled(): [boolean, (next: boolean) => void] {
  const [enabled, setEnabled] = useState<boolean>(() => getMoveSpeechEnabled());
  useEffect(() => {
    const sync = (evt: Event) => {
      const detail = (evt as CustomEvent<{ enabled?: boolean }>).detail;
      setEnabled(typeof detail?.enabled === 'boolean' ? detail.enabled : getMoveSpeechEnabled());
    };
    window.addEventListener(MOVE_SPEECH_EVENT, sync);
    return () => window.removeEventListener(MOVE_SPEECH_EVENT, sync);
  }, []);
  return [enabled, setEnabled];
}

export function hasSystemVoiceForLang(lang: 'en' | 'nl'): boolean | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  try {
    const voices = window.speechSynthesis.getVoices?.() ?? [];
    if (voices.length === 0) return null;
    return voices.some((v) => v.lang.toLowerCase().startsWith(lang));
  } catch {
    return null;
  }
}

function pickVoice(lang: 'en' | 'nl'): { voice: SpeechSynthesisVoice | null; effectiveLang: 'en' | 'nl' } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { voice: null, effectiveLang: lang };
  }
  const voices = window.speechSynthesis.getVoices?.() ?? [];
  const exactPrefix = lang === 'nl' ? 'nl' : 'en';
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(exactPrefix)) ?? null;
  if (match) return { voice: match, effectiveLang: lang };
  if (lang === 'nl') {
    const enFallback = voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? null;
    if (enFallback) return { voice: enFallback, effectiveLang: 'en' };
  }
  return { voice: null, effectiveLang: lang };
}

/**
 * General Move Speech (TTS) hook for regular sparring, computer responses, and game navigation.
 * Deduplicates against active E-Board speech, respects spoiler locks, cancels queued utterances
 * on rapid scrubbing, and waits 100ms after piece sound effects (past the 95ms castle double-tap).
 */
export function useMoveSpeech(params: {
  enabled: boolean;
  lang: LanguageId;
  moveId: string;
  san: string | null | undefined;
  uci: string | null | undefined;
  colorMoved: PieceColor;
  evalSpoilerLocked: boolean;
  suppressBecauseEBoardSpeaking?: boolean;
  onMissingVoice?: (requestedLang: 'en' | 'nl') => void;
}): void {
  const {
    enabled,
    lang,
    moveId,
    san,
    uci,
    colorMoved,
    evalSpoilerLocked,
    suppressBecauseEBoardSpeaking = false,
    onMissingVoice,
  } = params;

  const lastSpokenRef = useRef<string>('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(false);
  const warnedLangRef = useRef<string | null>(null);
  const onMissingVoiceRef = useRef(onMissingVoice);
  onMissingVoiceRef.current = onMissingVoice;

  useEffect(() => {
    if (!enabled || suppressBecauseEBoardSpeaking) {
      warnedLangRef.current = null;
      return;
    }
    if (lang !== 'nl') {
      warnedLangRef.current = null;
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const checkAndNotify = () => {
      if (warnedLangRef.current === lang) return;
      const hasVoice = hasSystemVoiceForLang(lang);
      if (hasVoice === false) {
        warnedLangRef.current = lang;
        onMissingVoiceRef.current?.(lang);
      }
    };

    checkAndNotify();
    const synth = window.speechSynthesis;
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', checkAndNotify);
      return () => synth.removeEventListener('voiceschanged', checkAndNotify);
    }
    return undefined;
  }, [enabled, lang, suppressBecauseEBoardSpeaking]);

  useEffect(() => {
    if (!mountedRef.current) {
      // Avoid announcing initial position on app launch
      mountedRef.current = true;
      lastSpokenRef.current = moveId;
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!enabled || suppressBecauseEBoardSpeaking) {
      lastSpokenRef.current = moveId;
      return;
    }
    if (!moveId || moveId === lastSpokenRef.current) return;
    if (!san && !uci) return;

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      lastSpokenRef.current = moveId;
      return;
    }

    lastSpokenRef.current = moveId;

    // Cancel stale queued utterances immediately when scrubbing quickly
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore Linux/headless speech-dispatcher absence
    }

    // 100ms delay so wood move audio & 95ms castle double-tap play cleanly before speech
    timerRef.current = setTimeout(() => {
      try {
        const { voice, effectiveLang } = pickVoice(lang);
        const text = formatMoveSpeechText(san || '', uci || '', colorMoved, {
          lang: effectiveLang,
          evalSpoilerLocked,
        });
        if (!text) return;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = voice?.lang ?? (effectiveLang === 'nl' ? 'nl-NL' : 'en-US');
        if (voice) utter.voice = voice;
        utter.rate = 1.02;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore environments without TTS runtime
      }
    }, 100);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [enabled, lang, moveId, san, uci, colorMoved, evalSpoilerLocked, suppressBecauseEBoardSpeaking]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);
}
