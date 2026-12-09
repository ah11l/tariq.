// محرك المؤثرات الصوتية الحيوية والمرحة (Web Audio API - يعمل دون اتصال)
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
    if (!this.enabled) this.stopBgm();
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, duration, type = 'sine', gainPeak = 0.14, delay = 0, freqEnd = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
    }
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  startBgm() {
    if (!this.enabled || this.bgmTimer) return;
    const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
    this.bgmTimer = setInterval(() => {
      if (!this.enabled) return;
      const f = notes[this.bgmStep % notes.length];
      this._tone(f, 0.14, 'triangle', 0.032, 0);
      if (this.bgmStep % 2 === 0) {
        this._tone(f * 0.5, 0.16, 'sine', 0.028, 0);
      }
      this.bgmStep++;
    }, 240);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  playClick() {
    this._tone(580, 0.06, 'triangle', 0.10, 0, 760);
  }

  playSwitchLane() {
    this._tone(340, 0.09, 'sine', 0.10, 0, 560);
  }

  playJump() {
    this._tone(320, 0.18, 'sine', 0.14, 0, 780);
    this._tone(480, 0.14, 'triangle', 0.08, 0.04, 920);
  }

  playSlide() {
    this._tone(480, 0.16, 'triangle', 0.11, 0, 190);
  }

  playLand() {
    this._tone(175, 0.07, 'sine', 0.08, 0, 95);
  }

  playCollect(streak = 1) {
    const base = 660 + (Math.min(3, streak) - 1) * 120;
    this._tone(base, 0.09, 'sine', 0.14, 0);
    this._tone(base * 1.33, 0.14, 'triangle', 0.13, 0.05);
  }

  playSlowMoStart() {
    this._tone(523.25, 0.14, 'sine', 0.09, 0, 440);
    this._tone(659.25, 0.18, 'triangle', 0.07, 0.08, 523.25);
  }

  playCorrect() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this._tone(f, 0.16, 'triangle', 0.14, i * 0.065);
    });
  }

  playWrong() {
    this._tone(260, 0.15, 'sawtooth', 0.09, 0, 180);
    this._tone(190, 0.24, 'triangle', 0.11, 0.12, 120);
  }

  playRoundFinish() {
    this.stopBgm();
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this._tone(f, 0.24, 'triangle', 0.14, i * 0.09);
    });
  }
}

export const soundEngine = new SoundEngine();
