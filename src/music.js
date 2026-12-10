const NOTE = {
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
};

const MELODY = [
  ['E4', 1], ['E4', 1], ['E4', 1], [null, 1],
  ['E4', 1], ['E4', 1], ['E4', 1], [null, 1],
  ['E4', 1], ['G4', 1], ['C4', 1], ['D4', 1],
  ['E4', 4],
  ['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1],
  ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 1],
  ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1],
  ['D4', 2], ['G4', 2],
];

const BPM = 150;
const BEAT = 60 / BPM;
const LOOP_BEATS = MELODY.reduce((sum, [, beats]) => sum + beats, 0);
const PARTIALS = [
  [1, 1],
  [2, 0.32],
  [3, 0.13],
  [4.16, 0.05],
];

export class JingleBells {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.timer = 0;
    this.nextLoopAt = 0;
    this.playing = false;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  start() {
    this.ensure();
    if (this.playing) return;
    this.playing = true;
    this.nextLoopAt = this.ctx.currentTime + 0.15;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.4);
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 250);
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    clearInterval(this.timer);
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  }

  schedule() {
    if (!this.playing) return;
    const ahead = this.ctx.currentTime + 2.5;
    while (this.nextLoopAt < ahead) {
      this.scheduleLoop(this.nextLoopAt);
      this.nextLoopAt += LOOP_BEATS * BEAT;
    }
  }

  scheduleLoop(startAt) {
    let at = startAt;
    for (const [name, beats] of MELODY) {
      const dur = beats * BEAT;
      if (name) this.playNote(NOTE[name], at, dur);
      at += dur;
    }
  }

  playNote(freq, at, dur) {
    const ring = Math.min(1.7, dur + 0.6);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(0.5, at + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    env.connect(this.master);
    for (const [mult, amp] of PARTIALS) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      const gain = this.ctx.createGain();
      gain.gain.value = amp;
      osc.connect(gain).connect(env);
      osc.start(at);
      osc.stop(at + ring + 0.05);
    }
  }
}
