export class AtelierAudio {
  constructor() {
    this.enabled = false;
    this.context = null;
    this.master = null;
    this.noiseBuffer = null;
    this.lastTime = 0;
    this.events = [
      { t: 12.5, hz: 164.8 },
      { t: 18.0, hz: 246.9 },
      { t: 25.9, hz: 196.0 },
      { t: 33.0, hz: 329.6 },
      { t: 36.3, hz: 246.9 },
    ];
  }

  async ensure() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.context.destination);
      const length = this.context.sampleRate * 2;
      this.noiseBuffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
        data[i] = last * 3.2;
      }
    }
    if (this.context.state === 'suspended') await this.context.resume();
    return true;
  }

  async setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled) await this.ensure();
    if (this.master && this.context) {
      this.master.gain.cancelScheduledValues(this.context.currentTime);
      this.master.gain.setTargetAtTime(enabled ? 0.22 : 0, this.context.currentTime, 0.08);
    }
    return this.enabled;
  }

  reset(time = 0) { this.lastTime = time; }

  update(time) {
    if (!this.enabled || !this.context || !this.master) {
      this.lastTime = time;
      return;
    }
    for (const event of this.events) {
      if (event.t > this.lastTime && event.t <= time) this.chime(event.hz);
    }
    this.lastTime = time;
  }

  chime(hz) {
    const context = this.context;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(hz, now);
    oscillator.frequency.exponentialRampToValueAtTime(hz * 0.992, now + 1.4);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.7);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + 1.8);

    const noise = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const noiseGain = context.createGain();
    noise.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(hz * 5.2, now);
    filter.Q.value = 0.7;
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.08, now + 0.12);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
    noise.connect(filter).connect(noiseGain).connect(this.master);
    noise.start(now);
    noise.stop(now + 1.3);
  }
}
