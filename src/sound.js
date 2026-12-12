// The shoreline runs on the audio clock, even when the sky is fast-forwarded.
(() => {
  'use strict';
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const tau = 2 * Math.PI;
  let height = 0.5, phase = 0.5, hour = 18;
  let ctx, master, water, music, beaches;
  let requested = false, sleepTimer, pumpTimer;
  let nextWave = 0, nextPhrase = 3.5, lastMix = -1;

  function gain(value, destination) {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(destination);
    return node;
  }

  function pan(value, destination) {
    const node = ctx.createStereoPanner();
    node.pan.value = value;
    node.connect(destination);
    return node;
  }

  function filter(type, frequency, destination) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = type === 'bandpass' ? 0.7 : -4;
    node.connect(destination);
    return node;
  }

  // A second noise bed consists of tiny overlapping bursts, like gravel
  // tumbling in the receding water. Both beds are shared across channels.
  function noise(gravel) {
    const rate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.floor(rate * 8.3), rate);
    const samples = buffer.getChannelData(0);
    const decay = Math.exp(-1 / (0.019 * rate));
    let burst = 0;
    for (let i = 0; i < samples.length; i++) {
      if (gravel && Math.random() < 64 / rate) burst += random(0.1, 0.9);
      samples[i] = random(-1, 1) * (gravel ? Math.min(1, burst) : 1);
      burst *= decay;
    }
    return buffer;
  }

  function loop(buffer, speed, destination) {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.playbackRate.value = speed;
    node.loop = true;
    node.connect(destination);
    node.start(0, random(0, buffer.duration));
  }

  function build() {
    master = gain(0, ctx.destination);
    water = gain(0.8, master);
    music = gain(0.65, master);
    const white = noise(false), shingle = noise(true);
    const wind = pan(0, water);
    const drift = ctx.createOscillator();
    drift.frequency.value = 0.027;
    drift.connect(gain(0.53, wind.pan));
    drift.start();
    loop(white, 0.83, filter('highpass', 95, filter('lowpass', 480, gain(0.19, wind))));

    beaches = [-0.64, 0.64].map(side => {
      const out = pan(side, water);
      const swell = gain(0.11, out), foam = gain(0, out);
      const cutoff = filter('lowpass', 540, swell);
      loop(white, 1 + side * 0.11, filter('highpass', 62, cutoff));
      loop(shingle, 1 - side * 0.23, filter('bandpass', 3400, foam));
      return { swell: swell.gain, foam: foam.gain, cutoff: cutoff.frequency };
    });
  }

  // Sweep the break across the stereo field. A crest grows brighter as it
  // curls, then the hiss trails behind the low wash on its return journey.
  function wave(at) {
    const duration = random(6.2, 9.5);
    const power = random(0.75, 1.05);
    const spread = random(-1.15, 1.15);
    beaches.forEach(({ swell, foam, cutoff }, i) => {
      const start = at + Math.max(0, i ? spread : -spread);
      const crest = start + duration * random(0.26, 0.33);
      const end = start + duration * 0.77;
      const level = power * random(0.34, 0.44);
      swell.setValueAtTime(0.11, start)
        .linearRampToValueAtTime(level, crest)
        .linearRampToValueAtTime(level * 0.81, crest + 0.55)
        .exponentialRampToValueAtTime(0.11, end);
      cutoff.setValueAtTime(540, start)
        .exponentialRampToValueAtTime(1150 + height * 820, crest + 0.35)
        .exponentialRampToValueAtTime(540, end);
      foam.setValueAtTime(0, crest - 0.45)
        .linearRampToValueAtTime(level * 0.18, crest + 0.38)
        .linearRampToValueAtTime(level * 0.09, crest + 1)
        .linearRampToValueAtTime(0, end);
    });
    return duration;
  }

  // A soft, detuned dyad under two higher notes from the D major pentatonic.
  function tone(at, semitones, attack, length, level, side, ratio = 1) {
    const source = ctx.createOscillator();
    source.frequency.value = 146.8324 * 2 ** (semitones / 12) * ratio;
    const envelope = gain(0, pan(side, music));
    envelope.gain.setValueAtTime(0, at)
      .linearRampToValueAtTime(level, at + attack)
      .exponentialRampToValueAtTime(0.00001, at + length);
    source.connect(envelope);
    source.start(at);
    source.stop(at + length);
  }

  function phrase(at) {
    const scale = [12, 14, 16, 19, 21, 24, 26, 28];
    const first = Math.floor(random(1, 6));
    const side = random(-0.65, 0.65);
    tone(at, 0, 3.2, 16, 0.023, -0.26);
    tone(at, 7, 3.7, 17, 0.019, 0.26, 1.0008);
    [first, first + (first > 3 ? -2 : 2)].forEach((index, i) => {
      const t = at + 0.4 + i * random(1.5, 3.4);
      const place = i ? -side : side;
      tone(t, scale[index], 0.062, 9, 0.039, place);
      tone(t, scale[index], 0.08, 4, 0.015, place, 2.004);
      tone(t, scale[index], 0.04, 2.3, 0.006, place, 3.06);
      tone(t + 0.55, scale[index], 0.28, 7, 0.009, -place, 0.998);
    });
  }

  function mix() {
    const now = ctx.currentTime;
    if (now - lastMix < 0.2) return;
    lastMix = now;
    const night = (1 + Math.cos(tau * hour / 24)) / 2;
    const light = (1 - Math.cos(tau * phase)) / 2;
    water.gain.setTargetAtTime(0.65 + 0.35 * height, now, 0.8);
    music.gain.setTargetAtTime(0.4 + 0.3 * night + 0.3 * light, now, 1.2);
  }

  function pump() {
    const now = ctx.currentTime;
    mix();
    if (nextWave < now + 1) {
      const at = Math.max(nextWave, now + 0.05);
      nextWave = at + wave(at);
    }
    if (nextPhrase < now + 1) {
      const at = Math.max(nextPhrase, now + 0.05);
      phrase(at);
      nextPhrase = at + random(19, 36);
    }
    pumpTimer = setTimeout(pump, 500);
  }

  async function sync() {
    if (!ctx) return;
    clearTimeout(sleepTimer);
    clearTimeout(pumpTimer);
    if (requested && !document.hidden) {
      const running = ctx.resume();
      master.gain.setTargetAtTime(0.56, ctx.currentTime, 0.35);
      pump();
      await running;
    } else {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.075);
      sleepTimer = setTimeout(() => ctx.suspend().catch(() => {}), 550);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (requested) sync().catch(() => {});
  });

  window.TideSound = {
    async enable() {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) throw new Error('Web Audio is unavailable');
        ctx = new Audio();
        try {
          build();
        } catch (error) {
          ctx.close().catch(() => {});
          ctx = null;
          throw error;
        }
      }
      requested = true;
      try {
        await sync();
      } catch (error) {
        requested = false;
        sync();
        throw error;
      }
      return requested;
    },
    disable() {
      requested = false;
      sync();
    },
    update(state) {
      if (Number.isFinite(state.height)) height = Math.min(1, Math.max(0, state.height));
      if (Number.isFinite(state.phase)) phase = state.phase;
      if (Number.isFinite(state.hour)) hour = state.hour;
      if (requested && !document.hidden) mix();
    }
  };
})();
