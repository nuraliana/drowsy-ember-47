// Synthesized sound only — no audio files, no network. Every effect is a small WebAudio
// recipe: a filtered noise burst for a chop, a rising blip for a pickup, a slow oscillator
// glide for a wolf howl, a low thud for a bite. The context is created on the first user
// gesture; before that every call is a silent no-op, so screenshot mode stays quiet.

export function createAudio() {
  let ctx = null;
  let master = null;
  let crackleTimer = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, filterFreq, vol) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  function unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); }

  return {
    unlock,
    chop() { noise(0.09, 900, 0.9); tone(140, 0.08, 'triangle', 0.5, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.5, 990); },
    build() { noise(0.16, 500, 0.7); tone(220, 0.12, 'square', 0.25, 180); },
    craft() { tone(520, 0.1, 'triangle', 0.45, 780); tone(780, 0.14, 'triangle', 0.4, 1040); },
    eat() { tone(300, 0.1, 'sine', 0.5, 210); tone(240, 0.12, 'sine', 0.4, 170); },
    hurt() { tone(110, 0.25, 'sawtooth', 0.6, 55); noise(0.2, 300, 0.6); },
    howl() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.linearRampToValueAtTime(640, t + 0.5);
      osc.frequency.linearRampToValueAtTime(520, t + 1.1);
      osc.frequency.linearRampToValueAtTime(380, t + 1.5);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + 1.6);
    },
    startCrackle() {
      if (!ensure() || crackleTimer !== null) return;
      crackleTimer = window.setInterval(() => {
        if (Math.random() < 0.6) noise(0.03 + Math.random() * 0.05, 2400, 0.12 + Math.random() * 0.15);
      }, 140);
    },
    stopCrackle() {
      if (crackleTimer !== null) { window.clearInterval(crackleTimer); crackleTimer = null; }
    },
  };
}
