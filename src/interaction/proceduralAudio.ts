import { InteractionAudioCue } from './types';

/**
 * Procedural Web Audio SFX Synthesizer (zero external MP3/WAV dependencies).
 * Gracefully degrades to a silent no-op in headless test runners or when muted.
 */
export class ProceduralInteractionAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public play(cue: InteractionAudioCue): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (
      freqStart: number,
      freqEnd: number,
      duration: number,
      type: OscillatorType = 'sine',
      gainVal = 0.08,
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + delay + duration);
      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(gainVal, now + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    };

    const noise = (duration: number, filterFreq: number, gainVal = 0.06, delay = 0) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + delay);
    };

    switch (cue) {
      case 'cup_pickup':
        tone(420, 660, 0.08, 'triangle', 0.07);
        break;
      case 'cup_place':
        tone(320, 170, 0.09, 'sine', 0.09);
        tone(820, 560, 0.04, 'triangle', 0.04, 0.01);
        break;
      case 'item_drop':
        tone(180, 75, 0.14, 'triangle', 0.09);
        break;
      case 'door_open':
        tone(220, 340, 0.18, 'sine', 0.06);
        break;
      case 'door_close':
        tone(260, 120, 0.16, 'triangle', 0.07);
        break;
      case 'grinder_run':
        noise(0.32, 740, 0.08);
        tone(130, 145, 0.28, 'sawtooth', 0.04);
        break;
      case 'espresso_pull':
        noise(0.36, 1200, 0.05);
        tone(160, 140, 0.34, 'sine', 0.05);
        break;
      case 'steam_milk':
        noise(0.38, 2800, 0.07);
        break;
      case 'syrup_pump':
        tone(540, 880, 0.11, 'sine', 0.06);
        break;
      case 'pos_beep':
        tone(980, 1240, 0.09, 'sine', 0.08);
        tone(1320, 1320, 0.08, 'sine', 0.06, 0.08);
        break;
      case 'cash_register':
        tone(1046, 1046, 0.08, 'triangle', 0.09);
        tone(1568, 1568, 0.16, 'triangle', 0.09, 0.07);
        break;
      case 'drink_serve':
        tone(523, 659, 0.1, 'sine', 0.07);
        tone(784, 988, 0.14, 'sine', 0.07, 0.08);
        break;
      case 'sip_slurp':
        noise(0.14, 1800, 0.04);
        break;
      case 'chair_sit':
        tone(175, 115, 0.11, 'triangle', 0.06);
        break;
      case 'clean_wipe':
        noise(0.22, 2100, 0.05);
        break;
      case 'repair_wrench':
        tone(640, 420, 0.09, 'square', 0.04);
        tone(760, 520, 0.09, 'square', 0.04, 0.1);
        break;
      case 'npc_greet':
        tone(440, 554, 0.09, 'sine', 0.05);
        break;
      case 'footstep':
        tone(110, 60, 0.05, 'triangle', 0.03);
        break;
    }
  }
}
