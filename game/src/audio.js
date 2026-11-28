// Every sound in Flipstone is synthesised here with WebAudio — no audio files. Stone thuds,
// leaf rustles, block placements, a gravity whoosh, a crystal chime, the beacon chord and the
// long drop into the void. The context starts on the first click, as browsers require.
export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    const length = Math.floor(ctx.sampleRate * 0.8);
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function ready() {
    if (muted) return false;
    const context = ensure();
    if (!context) return false;
    if (context.state === 'suspended') context.resume();
    return true;
  }

  function tone(freq, duration, type = 'sine', gain = 0.14, delay = 0, slideTo = null) {
    if (!ready()) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function noise(duration, gain, frequency, type = 'bandpass', delay = 0, sweepTo = null) {
    if (!ready()) return;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, start);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), start + duration);
    filter.Q.value = 1.1;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(amp).connect(master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  const mine = (id) => {
    if (id === 6) {
      noise(0.16, 0.16, 1800, 'highpass');
      tone(300, 0.09, 'triangle', 0.05, 0, 190);
    } else {
      noise(0.13, 0.2, 780, 'bandpass', 0, 420);
      tone(96, 0.13, 'triangle', 0.12, 0, 62);
    }
  };

  const place = () => {
    tone(196, 0.09, 'square', 0.06, 0, 150);
    noise(0.06, 0.1, 1500, 'highpass');
  };

  const flip = (dir) => {
    noise(0.45, 0.18, dir > 0 ? 500 : 1300, 'bandpass', 0, dir > 0 ? 1900 : 320);
    tone(150, 0.5, 'sine', 0.12, 0, dir > 0 ? 330 : 70);
    tone(75, 0.55, 'triangle', 0.08, 0.04, dir > 0 ? 180 : 44);
  };

  const crystal = () => {
    [880, 1174, 1568, 2093].forEach((freq, i) => tone(freq, 0.35, 'sine', 0.1, i * 0.07));
    noise(0.3, 0.07, 3000, 'highpass', 0.05);
  };

  const win = () => {
    [392, 494, 587, 784, 988].forEach((freq, i) => tone(freq, 1.5, 'triangle', 0.09, i * 0.12));
    tone(196, 2.0, 'sine', 0.12);
    noise(0.9, 0.06, 2600, 'highpass', 0.1);
  };

  const fall = () => {
    tone(420, 0.9, 'sawtooth', 0.09, 0, 55);
    noise(0.7, 0.1, 900, 'lowpass', 0.05, 160);
  };

  const hint = () => {
    tone(523, 0.12, 'triangle', 0.05);
    tone(784, 0.16, 'triangle', 0.04, 0.08);
  };

  return {
    mine,
    place,
    flip,
    crystal,
    win,
    fall,
    hint,
    unlock() {
      ready();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.55;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
