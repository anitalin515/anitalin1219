import type { CollisionSeverity, SurfaceType } from '../types/game';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmRunning = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.75;
      this.masterGain.connect(this.ctx.destination);

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.24;
      this.bgmGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.7;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        mute ? 0 : 0.75,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public startBgm() {
    const ctx = this.ensureContext();
    if (!ctx || this.bgmRunning) return;
    this.bgmRunning = true;

    // Upbeat anime kart arcade chord/arpeggio loop (138 BPM, 16th-ish steps)
    const bassNotes = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
    const leadNotes = [
      523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
      523.25, 587.33, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25,
    ];

    const stepMs = 155;
    const playStep = () => {
      if (!this.bgmRunning || !this.ctx || !this.bgmGain) return;
      if (this.ctx.state === 'running' && !this.muted) {
        const now = this.ctx.currentTime;
        const step = this.bgmStep++;

        // Bass pulse every 2 steps
        if (step % 2 === 0) {
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.value = bassNotes[Math.floor(step / 2) % bassNotes.length];
          g.gain.setValueAtTime(0.28, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.connect(g).connect(this.bgmGain);
          osc.start(now);
          osc.stop(now + 0.24);
        }

        // Bright arcade lead synth
        const leadOsc = this.ctx.createOscillator();
        const leadG = this.ctx.createGain();
        leadOsc.type = 'square';
        leadOsc.frequency.value = leadNotes[step % leadNotes.length];
        leadG.gain.setValueAtTime(0.09, now);
        leadG.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        leadOsc.connect(leadG).connect(this.bgmGain);
        leadOsc.start(now);
        leadOsc.stop(now + 0.14);

        // Crisp hi-hat tick
        if (step % 2 === 1) {
          this.playNoiseBurst(0.035, 0.045, 5200, this.bgmGain);
        }
      }
      this.bgmTimer = window.setTimeout(playStep, stepMs);
    };

    playStep();
  }

  public stopBgm() {
    this.bgmRunning = false;
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public updateEngineRpm(speedRatio: number, nitroActive: boolean) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;

    if (speedRatio <= 0.02) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
      }
      return;
    }

    if (!this.engineOsc || !this.engineGain) {
      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.sfxGain);
      this.engineOsc.start();
    }

    const freq = 58 + speedRatio * 105 + (nitroActive ? 45 : 0);
    const vol = Math.min(0.11, 0.03 + speedRatio * 0.07);
    this.engineOsc.frequency.setTargetAtTime(freq, ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(vol, ctx.currentTime, 0.06);
  }

  public playCountdown(val: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = val === 0 ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(val === 0 ? 880 : 440, now);
    if (val === 0) {
      osc.frequency.exponentialRampToValueAtTime(1174, now + 0.12);
    }
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (val === 0 ? 0.42 : 0.2));
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playNitro() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.35);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(g).connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.68);
    this.playNoiseBurst(0.55, 0.22, 1600, this.sfxGain);
  }

  public playCollision(severity: CollisionSeverity) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || severity === 'none') return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (severity === 'wobble') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(170, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.14);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (severity === 'spin') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.36);
      g.gain.setValueAtTime(0.3, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.4);
      this.playNoiseBurst(0.35, 0.25, 2200, this.sfxGain);
    } else {
      // Heavy crash off-track
      osc.type = 'square';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.42);
      g.gain.setValueAtTime(0.45, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(g).connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.48);
      this.playNoiseBurst(0.42, 0.38, 950, this.sfxGain);
    }
  }

  public playSurfaceCue(surface: SurfaceType) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || surface === 'road') return;
    if (surface === 'puddle') {
      this.playNoiseBurst(0.25, 0.26, 2600, this.sfxGain);
    } else if (surface === 'mud') {
      this.playNoiseBurst(0.22, 0.22, 650, this.sfxGain);
    } else if (surface === 'gravel') {
      this.playNoiseBurst(0.18, 0.18, 3200, this.sfxGain);
    } else {
      this.playNoiseBurst(0.14, 0.12, 1200, this.sfxGain);
    }
  }

  public playLapComplete() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const now = ctx.currentTime + i * 0.08;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g).connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.24);
    });
  }

  public playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const times = [0, 0.1, 0.2, 0.32, 0.48, 0.62];
    notes.forEach((freq, i) => {
      const now = ctx.currentTime + times[i];
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (i === notes.length - 1 ? 0.55 : 0.18));
      osc.connect(g).connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.6);
    });
  }

  private playNoiseBurst(
    duration: number,
    volume: number,
    filterFreq: number,
    dest: AudioNode
  ) {
    if (!this.ctx) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const g = this.ctx.createGain();
    const now = this.ctx.currentTime;
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter).connect(g).connect(dest);
    noise.start(now);
  }
}

export const soundEngine = new SoundEngine();
