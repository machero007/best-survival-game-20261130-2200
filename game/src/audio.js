// All sound in Ember Isle is synthesized with WebAudio: no audio files.
// The context is created on the first user gesture (the Start button),
// so the browser never blocks it.
window.Ember = window.Ember || {};

Ember.createAudio = function () {
  const A = {
    ctx: null,
    master: null,
    muted: false,
    padOn: false,
    noiseBuf: null,
    crackleTimer: 0,
  };

  A.ensure = function () {
    if (A.ctx) {
      if (A.ctx.state === 'suspended') A.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      A.ctx = new Ctx();
      A.master = A.ctx.createGain();
      A.master.gain.value = A.muted ? 0 : 0.9;
      A.master.connect(A.ctx.destination);
      const len = A.ctx.sampleRate;
      A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
      const data = A.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) {
      return false;
    }
  };

  A.setMuted = function (m) {
    A.muted = m;
    if (A.master) A.master.gain.value = m ? 0 : 0.9;
  };

  A.tone = function (freq, dur, type, vol, slideTo, delay) {
    if (!A.ensure()) return;
    const t0 = A.ctx.currentTime + (delay || 0);
    const osc = A.ctx.createOscillator();
    const g = A.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(A.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  };

  A.noise = function (dur, vol, filterFreq, delay) {
    if (!A.ensure()) return;
    const t0 = A.ctx.currentTime + (delay || 0);
    const src = A.ctx.createBufferSource();
    src.buffer = A.noiseBuf;
    src.loop = true;
    const f = A.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq || 1200;
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol || 0.2, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(A.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  };

  // One-off effects ------------------------------------------------------
  A.chop = function () { A.noise(0.09, 0.35, 900); A.tone(140, 0.1, 'triangle', 0.25, 70); };
  A.treeFall = function () { A.noise(0.5, 0.3, 500); A.tone(90, 0.4, 'sine', 0.3, 40); };
  A.pickup = function () { A.tone(660, 0.09, 'sine', 0.18, 990); };
  A.eat = function () { A.tone(420, 0.07, 'sine', 0.2, 520); A.tone(520, 0.08, 'sine', 0.18, 640, 0.08); };
  A.build = function () { A.noise(0.15, 0.25, 700); A.tone(220, 0.15, 'triangle', 0.2, 180); A.tone(330, 0.12, 'sine', 0.15, 440, 0.1); };
  A.deny = function () { A.tone(160, 0.18, 'square', 0.12, 110); };
  A.hurt = function () { A.tone(110, 0.25, 'sawtooth', 0.3, 55); A.noise(0.2, 0.25, 600); };
  A.growl = function () { A.tone(75, 0.7, 'sawtooth', 0.22, 55); A.tone(82, 0.7, 'sawtooth', 0.14, 60, 0.05); };
  A.win = function () { [523, 659, 784, 1047].forEach(function (f, i) { A.tone(f, 0.35, 'triangle', 0.2, null, i * 0.14); }); };
  A.lose = function () { [392, 330, 262, 196].forEach(function (f, i) { A.tone(f, 0.4, 'triangle', 0.18, null, i * 0.18); }); };
  A.click = function () { A.tone(880, 0.05, 'sine', 0.12, 660); };

  // Ambient pad: two slow detuned sines through a lowpass, started once.
  A.startPad = function () {
    if (!A.ensure() || A.padOn) return;
    A.padOn = true;
    const g = A.ctx.createGain();
    g.gain.value = 0.035;
    const f = A.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 600;
    [110, 164.81, 220.5].forEach(function (freq, i) {
      const o = A.ctx.createOscillator();
      o.type = i === 2 ? 'triangle' : 'sine';
      o.frequency.value = freq;
      o.detune.value = i === 0 ? -4 : 3;
      o.connect(f);
      o.start();
    });
    const lfo = A.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = A.ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(f.frequency);
    lfo.start();
    f.connect(g);
    g.connect(A.master);
  };

  // Fire crackle near a campfire: short random pops, throttled by the caller.
  A.crackle = function () {
    if (!A.ctx) return;
    A.noise(0.03 + Math.random() * 0.04, 0.05 + Math.random() * 0.08, 2500 + Math.random() * 2000);
  };

  return A;
};
