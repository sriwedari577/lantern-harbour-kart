// Tiny WebAudio synth — no audio files. Engine hum follows speed, and every
// race event (countdown, item roulette, boost, spin, finish fanfare) gets a
// short original chirp. Created lazily on the first user gesture; silent and
// harmless where WebAudio is unavailable (headless screenshots included).
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 620;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch { return false; }
  }

  function tone(freq, dur = 0.14, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    engine(speedPct, drifting) {
      if (!ctx || !engineOsc) return;
      engineOsc.frequency.value = 58 + speedPct * 165 + (drifting ? 26 : 0);
      engineGain.gain.value = speedPct > 0.02 ? 0.028 : 0;
    },
    event(name) {
      if (!ctx) return; // never create audio without a gesture
      if (name === 'count') tone(440, 0.16, 'square', 0.14);
      else if (name === 'go') { tone(880, 0.34, 'square', 0.16); tone(1320, 0.3, 'triangle', 0.1, null, 0.05); }
      else if (name === 'itembox') tone(990, 0.1, 'triangle', 0.12, 1560);
      else if (name === 'itemready') { tone(784, 0.1, 'square', 0.1); tone(1175, 0.16, 'square', 0.1, null, 0.09); }
      else if (name === 'driftboost') tone(320, 0.4, 'sawtooth', 0.1, 980);
      else if (name === 'use:tart') tone(420, 0.45, 'sawtooth', 0.12, 1240);
      else if (name === 'use:bubble') tone(620, 0.3, 'sine', 0.14, 940);
      else if (name === 'use:soap') tone(520, 0.22, 'triangle', 0.1, 240);
      else if (name === 'use:bell') { tone(1568, 0.5, 'sine', 0.16); tone(2093, 0.45, 'sine', 0.1, null, 0.07); }
      else if (name === 'spin') tone(700, 0.55, 'square', 0.11, 140);
      else if (name === 'shieldblock') tone(1180, 0.18, 'sine', 0.14, 760);
      else if (name === 'bump') tone(150, 0.14, 'square', 0.13, 90);
      else if (name === 'lap') { tone(659, 0.12, 'square', 0.1); tone(988, 0.2, 'square', 0.1, null, 0.1); }
      else if (name === 'finish') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.14, null, i * 0.15));
    },
  };
}
