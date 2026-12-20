/**
 * UI sound effects powered strictly by the CC0 WAV library from
 * https://github.com/wyzowl/sfx-kit/tree/main/sounds (stored locally in /assets/sfx/).
 * No sounds are synthesized or generated.
 */

export type SfxName =
  | 'click'
  | 'toggleOn'
  | 'toggleOff'
  | 'success'
  | 'error'
  | 'message'
  | 'attention'
  | 'shimmer'
  | 'whoosh';

const SFX_FILES: Record<SfxName, string> = {
  click: 'assets/sfx/click-tap-soft.wav',
  toggleOn: 'assets/sfx/click-toggle-on-soft.wav',
  toggleOff: 'assets/sfx/click-toggle-off-soft.wav',
  success: 'assets/sfx/notification-success-soft.wav',
  error: 'assets/sfx/notification-error-soft.wav',
  message: 'assets/sfx/notification-message-in-soft.wav',
  attention: 'assets/sfx/notification-attention-soft.wav',
  shimmer: 'assets/sfx/shimmer-medium-soft.wav',
  whoosh: 'assets/sfx/whoosh-fast-soft.wav',
};

const MUTE_KEY = 'vital_sfx_muted';

class SfxPlayer {
  private cache = new Map<SfxName, HTMLAudioElement>();
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = window.localStorage.getItem(MUTE_KEY) === '1';
      } catch {
        this.muted = false;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Ignore storage failure
      }
    }
    if (!muted) {
      this.play('toggleOn', 0.45);
    }
  }

  public toggleMute(): boolean {
    const next = !this.muted;
    this.setMuted(next);
    return next;
  }

  public play(name: SfxName, volume = 0.35): void {
    if (this.muted || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const base = import.meta.env.BASE_URL || '/';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    const url = `${normalizedBase}${SFX_FILES[name]}`;

    let audio = this.cache.get(name);
    if (!audio) {
      audio = new Audio(url);
      audio.preload = 'none';
      this.cache.set(name, audio);
    }

    try {
      const clone = audio.cloneNode(true) as HTMLAudioElement;
      clone.volume = Math.max(0, Math.min(1, volume));
      const p = clone.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Ignore autoplay restrictions before first user gesture
        });
      }
    } catch {
      // Ignore audio playback errors
    }
  }
}

export const sfx = new SfxPlayer();
