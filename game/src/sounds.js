// Tiny WebAudio synth: every sound is made in code, so the game loads nothing over
// the network. The context is created on the first pointer gesture (browsers block
// audio before one); every call before that is a silent no-op.

export function createSounds() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  /** One oscillator blip: frequency, seconds, wave shape, peak gain. */
  function blip(frequency, seconds, type, gain) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    amp.gain.setValueAtTime(0.0001, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.02);
  }

  /** A slow downward slide, for the old door's creak. */
  function creak() {
    const ctx = ensure();
    if (ctx === null || muted) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + 0.45);
    amp.gain.setValueAtTime(0.0001, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 0.05);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    click() { blip(660, 0.07, 'sine', 0.05); },
    walk() { blip(220, 0.05, 'triangle', 0.02); },
    pickup() { blip(880, 0.09, 'sine', 0.07); setTimeout(() => blip(1320, 0.12, 'sine', 0.06), 70); },
    use() { blip(520, 0.1, 'triangle', 0.06); setTimeout(() => blip(780, 0.12, 'triangle', 0.05), 90); },
    door() { creak(); },
    purr() { blip(140, 0.3, 'sine', 0.05); setTimeout(() => blip(150, 0.3, 'sine', 0.04), 160); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'sine', 0.07), i * 130));
    },
    lose() {
      [392, 330, 262].forEach((f, i) => setTimeout(() => blip(f, 0.4, 'triangle', 0.06), i * 180));
    },
  };
}
