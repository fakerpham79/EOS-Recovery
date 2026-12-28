/**
 * Modular SFX adapter.
 *
 * Lưu ý bảo toàn SFX: Bản khôi phục ban đầu (Learning_Hub_Foundation_v1) không chứa
 * file âm thanh hay mã nguồn SFX cũ (thư mục src/services trống). Module này giữ
 * giao diện cắm-ghép (registry) để nối các file SFX gốc nếu được bổ sung sau,
 * đồng thời dùng Web Audio API nhẹ nhàng làm fallback tùy chọn khi người dùng bật âm thanh.
 */

export type SfxEvent =
  | 'click'
  | 'bookmark'
  | 'complete'
  | 'correct'
  | 'review'
  | 'incorrect'
  | 'levelUp'
  | 'timerDone';

const legacyAudioRegistry = new Map<SfxEvent, string>();

let enabled = true;
let volume = 0.35;
let audioCtx: AudioContext | null = null;

export function configureSfx(opts: { enabled?: boolean; volume?: number }) {
  if (typeof opts.enabled === 'boolean') enabled = opts.enabled;
  if (typeof opts.volume === 'number') volume = Math.max(0, Math.min(1, opts.volume));
}

export function getSfxConfig() {
  return { enabled, volume, registeredLegacyEvents: [...legacyAudioRegistry.keys()] };
}

/**
 * Gắn URL file âm thanh SFX cũ (mp3/wav/ogg) cho một sự kiện cụ thể mà không thay đổi file gốc.
 */
export function registerLegacySfx(event: SfxEvent, url: string) {
  legacyAudioRegistry.set(event, url);
}

export function clearLegacySfx(event?: SfxEvent) {
  if (event) legacyAudioRegistry.delete(event);
  else legacyAudioRegistry.clear();
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  startOffset = 0,
  gainScale = 1,
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume * 0.16 * gainScale), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSfx(event: SfxEvent) {
  if (!enabled || volume <= 0 || typeof window === 'undefined') return;

  // Ưu tiên phát SFX gốc nếu đã được đăng ký.
  const legacyUrl = legacyAudioRegistry.get(event);
  if (legacyUrl && typeof Audio !== 'undefined') {
    try {
      const audio = new Audio(legacyUrl);
      audio.volume = volume;
      audio.play().catch(() => {});
      return;
    } catch {
      // Fallback sang Web Audio bên dưới.
    }
  }

  const ctx = getContext();
  if (!ctx) return;

  switch (event) {
    case 'click':
      playTone(ctx, 520, 0.045, 'triangle', 0, 0.45);
      break;
    case 'bookmark':
      playTone(ctx, 587, 0.09, 'sine', 0, 0.6);
      playTone(ctx, 880, 0.14, 'sine', 0.06, 0.5);
      break;
    case 'complete':
      playTone(ctx, 523.25, 0.12, 'triangle', 0, 0.8);
      playTone(ctx, 659.25, 0.14, 'triangle', 0.08, 0.8);
      playTone(ctx, 783.99, 0.24, 'sine', 0.17, 0.9);
      break;
    case 'correct':
      playTone(ctx, 587.33, 0.11, 'sine', 0, 0.75);
      playTone(ctx, 880, 0.2, 'sine', 0.08, 0.85);
      break;
    case 'review':
      playTone(ctx, 440, 0.14, 'triangle', 0, 0.6);
      playTone(ctx, 523.25, 0.16, 'triangle', 0.1, 0.6);
      break;
    case 'incorrect':
      playTone(ctx, 293.66, 0.13, 'sawtooth', 0, 0.32);
      playTone(ctx, 246.94, 0.18, 'sawtooth', 0.1, 0.28);
      break;
    case 'levelUp':
      playTone(ctx, 523.25, 0.12, 'triangle', 0, 0.8);
      playTone(ctx, 659.25, 0.12, 'triangle', 0.09, 0.8);
      playTone(ctx, 783.99, 0.14, 'triangle', 0.18, 0.85);
      playTone(ctx, 1046.5, 0.34, 'sine', 0.28, 1);
      break;
    case 'timerDone':
      playTone(ctx, 659.25, 0.18, 'sine', 0, 0.85);
      playTone(ctx, 659.25, 0.18, 'sine', 0.24, 0.85);
      playTone(ctx, 880, 0.35, 'sine', 0.48, 0.95);
      break;
  }
}
