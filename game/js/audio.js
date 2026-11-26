// audio.js -- every sound is synthesised with WebAudio: a two-oscillator
// engine hum whose pitch follows RPM, filtered noise for wind, and short
// blips for events. No audio files, no network. Browsers only allow sound
// after a user gesture, so the context is created lazily on first input.

export function createAudio() {
  let ctx = null;
  let engineOsc = null, engineGain = null;
  let windSrc = null, windGain = null;
  let muted = false;

  function ensure() {
    if (ctx || muted) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (err) {
      ctx = null;
      return;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    windSrc.connect(windFilter).connect(windGain).connect(ctx.destination);
    windSrc.start();
  }

  function blip(freq, dur, type, vol) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() {
      muted = !muted;
      if (muted && ctx) ctx.suspend();
      if (!muted && ctx) ctx.resume();
      return muted;
    },
    update(rpm, speedKnots) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(55 + rpm * 95, t, 0.08);
      engineGain.gain.setTargetAtTime(0.015 + rpm * 0.05, t, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.09, speedKnots * 0.0006), t, 0.15);
    },
    ringChime() { blip(880, 0.16, 'sine', 0.16); setTimeout(() => blip(1318, 0.22, 'sine', 0.14), 70); },
    stallWarn() { blip(196, 0.12, 'square', 0.07); },
    thud() { blip(70, 0.35, 'triangle', 0.3); },
    fanfare() { blip(523, 0.14, 'triangle', 0.15); setTimeout(() => blip(784, 0.2, 'triangle', 0.15), 120); },
  };
}
