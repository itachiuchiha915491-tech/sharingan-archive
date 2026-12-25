(() => {
  class DojutsuAudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.muted = true; // Starts muted until user taps the small mute button
      this.lastPlayTime = 0;

      // Fixed repo track shared with all visitors (update path if yours differs)
      this.trackUrl = 'theme.mp4';
      this.player = new Audio(this.trackUrl);
      this.player.loop = true;
      this.player.preload = 'metadata';
      this.player.volume = 0.55;
      this.player.muted = this.muted;
    }

    ensureContext() {
      if (this.ctx) return this.ctx;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0.0001 : 0.28;
      this.master.connect(this.ctx.destination);
      return this.ctx;
    }

    async setMuted(mute) {
      this.muted = Boolean(mute);
      const ctx = this.ensureContext();
      if (!ctx || !this.master) return !this.muted;

      if (!this.muted && ctx.state === 'suspended') {
        try { await ctx.resume(); } catch {}
      }

      const now = ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.28, now, 0.03);

      if (this.player) {
        this.player.muted = this.muted;
        if (!this.muted) {
          this.player.play().catch(() => {});
        } else {
          this.player.pause();
        }
      }

      return !this.muted;
    }

    async toggleMute() {
      return this.setMuted(!this.muted);
    }

    isEnabled() {
      return !this.muted;
    }

    playActivate(d = {}) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.master) return;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      if (now - this.lastPlayTime < 0.09) return;
      this.lastPlayTime = now;

      const type = d.type || 'tomoe';

      let baseFreq = 110;
      let wave = 'triangle';
      let secondRatio = 1.5;

      if (type === 'byakugan' || type === 'tenseigan') {
        baseFreq = 220;
        wave = 'sine';
        secondRatio = 2.0;
      } else if (type === 'toad' || type === 'kurama' || type === 'sixpaths') {
        baseFreq = 82;
        wave = 'sawtooth';
        secondRatio = 1.498;
      } else if (type === 'rinnegan' || type === 'rinnesh') {
        baseFreq = 65.4;
        wave = 'triangle';
        secondRatio = 1.498;
      } else if (type === 'itachi' || type === 'sasuke' || type === 'madara' || type === 'obito') {
        baseFreq = 98;
        wave = 'sawtooth';
        secondRatio = 1.335;
      }

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(type === 'byakugan' || type === 'tenseigan' ? 1900 : 880, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.55);
      filter.Q.value = 3.2;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.45, now + 0.025);
      env.gain.exponentialRampToValueAtTime(0.0008, now + 0.62);

      const osc1 = ctx.createOscillator();
      osc1.type = wave;
      osc1.frequency.setValueAtTime(baseFreq * 1.35, now);
      osc1.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.24);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(baseFreq * secondRatio, now);
      osc2.frequency.exponentialRampToValueAtTime(baseFreq * secondRatio * 0.96, now + 0.45);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(this.master);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.65);
      osc2.stop(now + 0.65);
    }
  }

  const engine = new DojutsuAudioEngine();
  window.AudioEngine = engine;
})();
