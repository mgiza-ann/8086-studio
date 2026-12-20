/**
 * 8086 Studio - SmartLift 8086
 * Synthesized Electromechanical Audio Engine (Web Audio API)
 * Provides subtle motor hum, floor arrival chime, door glide & alarm tones without external assets.
 */

class SoundServiceClass {
  private ctx: AudioContext | null = null;
  private enabled: boolean = false;
  private motorOsc: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private lastAlarmTime: number = 0;
  private lastDoorSoundTime: number = 0;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopMotorHum();
    } else {
      this.ensureContext();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public updateMotorHum(speedAbs: number): void {
    if (!this.enabled || speedAbs < 0.03) {
      this.stopMotorHum();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.motorOsc || !this.motorGain) {
      this.motorOsc = ctx.createOscillator();
      this.motorGain = ctx.createGain();
      this.motorOsc.type = 'triangle';
      this.motorGain.gain.value = 0.015;
      this.motorOsc.connect(this.motorGain);
      this.motorGain.connect(ctx.destination);
      this.motorOsc.start();
    }
    const freq = 72 + Math.min(1, speedAbs / 0.7) * 58;
    this.motorOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.08);
    this.motorGain.gain.setTargetAtTime(0.025, ctx.currentTime, 0.08);
  }

  public stopMotorHum(): void {
    if (this.motorGain && this.ctx) {
      try {
        this.motorGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      } catch {
        // ignore
      }
    }
    if (this.motorOsc) {
      try {
        this.motorOsc.stop(this.ctx ? this.ctx.currentTime + 0.08 : 0);
        this.motorOsc.disconnect();
      } catch {
        // ignore
      }
      this.motorOsc = null;
      this.motorGain = null;
    }
  }

  public playArrivalChime(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const playTone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    // Classic elevator two-tone "ding-dong"
    playTone(880, now, 0.32);
    playTone(659.25, now + 0.16, 0.45);
  }

  public playDoorSound(): void {
    if (!this.enabled) return;
    const nowMs = Date.now();
    if (nowMs - this.lastDoorSoundTime < 700) return;
    this.lastDoorSoundTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(220, now + 0.18);
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playAlarmPulse(): void {
    if (!this.enabled) return;
    const nowMs = Date.now();
    if (nowMs - this.lastAlarmTime < 900) return;
    this.lastAlarmTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(740, now);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }
}

export const SoundService = new SoundServiceClass();
