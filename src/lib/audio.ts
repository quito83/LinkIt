'use client';

/**
 * Procedural Web Audio API sound synthesizer for LinkIt.
 * Gracefully handles locked AudioContext, SSR, and headless environments.
 */

let soundEnabled = true;
let audioCtx: AudioContext | null = null;

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;

    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        // Browser autoplay policy may keep context suspended until user gesture
      });
    }
    return audioCtx;
  } catch {
    return null;
  }
}

interface ToneOptions {
  freq: number;
  endFreq?: number;
  duration?: number;
  delay?: number;
  gain?: number;
  type?: OscillatorType;
}

function scheduleTone(ctx: AudioContext, opts: ToneOptions): void {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const duration = opts.duration ?? 0.12;
  const maxGain = opts.gain ?? 0.12;

  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();

  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, start);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), start + duration);
  }

  gainNode.gain.setValueAtTime(0.0001, start);
  gainNode.gain.exponentialRampToValueAtTime(maxGain, start + 0.012);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function withAudio(enabledOverride: boolean | undefined, fn: (ctx: AudioContext) => void): void {
  const enabled = enabledOverride ?? soundEnabled;
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    fn(ctx);
  } catch {
    // Never allow audio errors to disrupt gameplay
  }
}

export function playTap(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 520, endFreq: 680, duration: 0.06, gain: 0.08, type: 'triangle' });
  });
}

export function playPass(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 440, endFreq: 720, duration: 0.11, gain: 0.11, type: 'triangle' });
    scheduleTone(ctx, {
      freq: 660,
      endFreq: 990,
      duration: 0.15,
      delay: 0.07,
      gain: 0.1,
      type: 'sine',
    });
  });
}

export function playCoin(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 987.77, duration: 0.08, gain: 0.1, type: 'sine' }); // B5
    scheduleTone(ctx, { freq: 1318.51, duration: 0.18, delay: 0.065, gain: 0.11, type: 'sine' }); // E6
  });
}

export function playUrgentTick(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 780, endFreq: 520, duration: 0.055, gain: 0.09, type: 'triangle' });
    scheduleTone(ctx, {
      freq: 620,
      endFreq: 420,
      duration: 0.055,
      delay: 0.09,
      gain: 0.07,
      type: 'triangle',
    });
  });
}

export function playBoomerang(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 380, endFreq: 860, duration: 0.14, gain: 0.11, type: 'triangle' });
    scheduleTone(ctx, {
      freq: 860,
      endFreq: 420,
      duration: 0.16,
      delay: 0.12,
      gain: 0.1,
      type: 'triangle',
    });
  });
}

export function playCheer(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 523.25, duration: 0.11, gain: 0.09, type: 'sine' }); // C5
    scheduleTone(ctx, { freq: 659.25, duration: 0.11, delay: 0.06, gain: 0.09, type: 'sine' }); // E5
    scheduleTone(ctx, { freq: 783.99, duration: 0.18, delay: 0.12, gain: 0.1, type: 'sine' }); // G5
  });
}

export function playSpawn(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 440, duration: 0.1, gain: 0.08, type: 'sine' });
    scheduleTone(ctx, { freq: 554.37, duration: 0.1, delay: 0.07, gain: 0.09, type: 'sine' });
    scheduleTone(ctx, { freq: 659.25, duration: 0.2, delay: 0.14, gain: 0.1, type: 'triangle' });
  });
}

export function playSuccess(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 587.33, duration: 0.1, gain: 0.09, type: 'triangle' }); // D5
    scheduleTone(ctx, { freq: 880, duration: 0.2, delay: 0.08, gain: 0.11, type: 'sine' }); // A5
  });
}

export function playError(enabled?: boolean): void {
  withAudio(enabled, (ctx) => {
    scheduleTone(ctx, { freq: 260, endFreq: 180, duration: 0.14, gain: 0.1, type: 'sawtooth' });
    scheduleTone(ctx, {
      freq: 190,
      endFreq: 130,
      duration: 0.18,
      delay: 0.1,
      gain: 0.09,
      type: 'triangle',
    });
  });
}
