import type { AmbientNoiseKind, SoundProfile } from '../types';

let audioCtx: AudioContext | null = null;
let ambientSource: AudioBufferSourceNode | null = null;
let ambientGain: GainNode | null = null;
let ambientCurrentKind: AmbientNoiseKind = 'off';

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function createNoiseBuffer(ctx: AudioContext, durationMs: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor((sampleRate * durationMs) / 1000));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25));
  }
  return buffer;
}

function connectWithPan(
  ctx: AudioContext,
  node: AudioNode,
  pan = 0
): AudioNode {
  if (Math.abs(pan) > 0.01 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.65, Math.min(0.65, pan));
    node.connect(panner);
    panner.connect(ctx.destination);
    return panner;
  }
  node.connect(ctx.destination);
  return node;
}

export function playKeySound(
  profile: SoundProfile,
  kind: 'ok' | 'space' | 'enter' | 'error' | 'zwnj' | 'complete' | 'word-ok',
  volume = 0.8,
  opts?: { pan?: number; velocity?: number }
) {
  if (profile === 'off' || volume <= 0.01) return;
  const ctx = getCtx();
  if (!ctx) return;

  const vol = Math.max(0.05, Math.min(1, volume));
  const pan = opts?.pan ?? 0;
  const velScale = Math.max(0.88, Math.min(1.16, opts?.velocity ?? 1));
  const now = ctx.currentTime;

  if (kind === 'word-ok') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.025);
    gain.gain.setValueAtTime(0.022 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
    return;
  }

  if (kind === 'error') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(105, now + 0.085);
    gain.gain.setValueAtTime(0.085 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    connectWithPan(ctx, gain, pan);
    osc.start(now);
    osc.stop(now + 0.1);
    return;
  }

  if (kind === 'complete') {
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.055 * vol, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
    return;
  }

  if (kind === 'zwnj') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.045);
    gain.gain.setValueAtTime(0.04 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
    return;
  }

  const isSpace = kind === 'space';
  const isEnter = kind === 'enter';
  const pitchJitter = (0.94 + Math.random() * 0.12) * velScale;
  const stabilizerScale = isEnter ? 0.78 : isSpace ? 0.72 : 1;

  if (profile === 'topre') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 178 * stabilizerScale;
    osc.frequency.setValueAtTime(base * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.45, now + 0.045);
    gain.gain.setValueAtTime((isSpace || isEnter ? 0.11 : 0.085) * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    connectWithPan(ctx, gain, pan);
    osc.start(now);
    osc.stop(now + 0.06);

    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 18);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isSpace || isEnter ? 920 : 1400;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.05 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);
  } else if (profile === 'holy-panda') {
    // Punchy rounded tactile thock
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = 290 * stabilizerScale * pitchJitter;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.042);
    gain.gain.setValueAtTime((isSpace ? 0.115 : 0.095) * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    osc.connect(gain);
    connectWithPan(ctx, gain, pan);
    osc.start(now);
    osc.stop(now + 0.052);

    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 20);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (isSpace ? 1150 : 1950) * pitchJitter;
    filter.Q.value = 1.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.07 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);
  } else if (profile === 'oil-king') {
    // Deep muted creamy linear
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 138 * stabilizerScale * pitchJitter;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.048);
    gain.gain.setValueAtTime((isSpace ? 0.11 : 0.09) * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    osc.connect(gain);
    connectWithPan(ctx, gain, pan);
    osc.start(now);
    osc.stop(now + 0.056);

    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isSpace ? 720 : 980;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.045 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);
  } else if (profile === 'quiet-laptop') {
    // Soft crisp scissor-switch tap
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 10);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (isSpace ? 1100 : 1850) * pitchJitter;
    filter.Q.value = 2.0;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.036 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);
  } else if (profile === 'cherry-blue') {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (isSpace || isEnter ? 2500 : 3900) * pitchJitter;
    filter.Q.value = 3.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.11 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280 * stabilizerScale * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.028);
    gain.gain.setValueAtTime(0.045 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    connectWithPan(ctx, gain, pan);
    osc.start(now);
    osc.stop(now + 0.035);
  } else if (profile === 'cherry-brown') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 * stabilizerScale * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.032);
    gain.gain.setValueAtTime(0.075 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    osc.connect(gain);
    connectWithPan(ctx, gain, pan);
    osc.start(now);
    osc.stop(now + 0.04);

    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = (isSpace ? 1300 : 2100) * pitchJitter;
    filter.Q.value = 1.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.055 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);
  } else if (profile === 'cherry-red') {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 14);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = (isSpace ? 1050 : 1650) * pitchJitter;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.065 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150 * stabilizerScale * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.025);
    gain.gain.setValueAtTime(0.04 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(gain);
    connectWithPan(ctx, gain, pan);
    osc.start(now);
    osc.stop(now + 0.032);
  } else if (profile === 'linear') {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 16);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = (isSpace || isEnter ? 820 : 1200) * pitchJitter;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.048 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);
  } else if (profile === 'typewriter') {
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, 26);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = isSpace || isEnter ? 1200 : 1900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.105 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    noise.connect(filter);
    filter.connect(ng);
    connectWithPan(ctx, ng, pan);
    noise.start(now);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(510 * (isEnter ? 0.52 : isSpace ? 0.42 : 1) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.025);
    gain.gain.setValueAtTime(0.026 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(gain);
    connectWithPan(ctx, gain, pan);
    osc.start(now);
    osc.stop(now + 0.03);
  }
}

export const SOUND_PROFILE_LABELS: Record<SoundProfile, string> = {
  topre: 'تاپر (عمیق و ملایم)',
  'holy-panda': 'هالی پاندا (لمسی کوبنده)',
  'oil-king': 'اویل کینگ (بم و نرم)',
  'cherry-brown': 'قهوه‌ای (لمسی متعادل)',
  'cherry-red': 'قرمز (خطی روان)',
  'cherry-blue': 'آبی (کلیکی)',
  'quiet-laptop': 'لپ‌تاپ بی‌صدا',
  linear: 'سایلنت (بسیار آرام)',
  typewriter: 'ماشین تحریر کلاسیک',
  off: 'بی‌صدا',
};

/** Pure Web Audio ambient focus noise (zero external files) */
export function setAmbientNoise(kind: AmbientNoiseKind, volume = 0.25): void {
  if (kind === ambientCurrentKind && ambientGain) {
    ambientGain.gain.value = Math.max(0.01, Math.min(0.22, volume * 0.16));
    return;
  }
  if (ambientSource) {
    try {
      ambientSource.stop();
      ambientSource.disconnect();
    } catch {
      // Ignore already stopped source
    }
    ambientSource = null;
  }
  if (ambientGain) {
    try {
      ambientGain.disconnect();
    } catch {
      // Ignore
    }
    ambientGain = null;
  }
  ambientCurrentKind = kind;
  if (kind === 'off') return;

  const ctx = getCtx();
  if (!ctx) return;

  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  if (kind === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.8;
    }
  } else {
    // Gentle filtered rain texture
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99 * b0 + white * 0.04;
      b1 = 0.92 * b1 + white * 0.09;
      data[i] = (b0 + b1 + white * 0.05) * 1.4;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = kind === 'brown' ? 320 : 1250;

  const gain = ctx.createGain();
  gain.gain.value = Math.max(0.01, Math.min(0.22, volume * 0.16));

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();

  ambientSource = src;
  ambientGain = gain;
}

export function playMetronomeTick(accent = false, volume = 0.8): void {
  const ctx = getCtx();
  if (!ctx) return;
  const vol = Math.max(0.05, Math.min(1, volume));
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(accent ? 880 : 620, now);
  osc.frequency.exponentialRampToValueAtTime(accent ? 520 : 380, now + 0.025);
  gain.gain.setValueAtTime((accent ? 0.04 : 0.025) * vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.035);
}

export function speakDictation(text: string, lang: 'fa' | 'en', rate = 0.92): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === 'fa' ? 'fa-IR' : 'en-US';
    utter.rate = Math.max(0.6, Math.min(1.4, rate));
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopDictation(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}
