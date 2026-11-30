// Synthesized sounds only (WebAudio, no files): a chop, a pickup blip, an eat
// munch, a build thud, a hurt yelp, a wolf growl, a dawn chime and a game-over
// descent. Created lazily on the first user gesture; M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackleTimer = null;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, freq) {
    const c = ensure();
    if (!c || muted) return;
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(c.destination);
    src.start(t);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    chop() {
      noise(0.09, 0.25, 900);
      tone(140, 0.08, 'triangle', 0.2, 70);
    },
    pickup() {
      tone(660, 0.09, 'sine', 0.16, 990);
    },
    eat() {
      tone(300, 0.07, 'triangle', 0.18, 220);
      setTimeout(() => tone(260, 0.07, 'triangle', 0.16, 190), 90);
    },
    build() {
      noise(0.16, 0.3, 500);
      tone(90, 0.18, 'sine', 0.3, 55);
    },
    hurt() {
      tone(320, 0.22, 'sawtooth', 0.16, 110);
    },
    growl() {
      tone(70, 0.5, 'sawtooth', 0.14, 55);
    },
    swing() {
      noise(0.08, 0.12, 2400);
    },
    wolfDown() {
      tone(520, 0.12, 'sine', 0.16, 780);
      setTimeout(() => tone(780, 0.14, 'sine', 0.14, 1040), 110);
    },
    dawn() {
      tone(523, 0.25, 'sine', 0.14);
      setTimeout(() => tone(784, 0.35, 'sine', 0.14), 180);
    },
    night() {
      tone(196, 0.4, 'sine', 0.12, 147);
      setTimeout(() => tone(147, 0.5, 'sine', 0.1, 98), 220);
    },
    over() {
      tone(392, 0.3, 'triangle', 0.18, 311);
      setTimeout(() => tone(311, 0.3, 'triangle', 0.18, 233), 280);
      setTimeout(() => tone(233, 0.55, 'triangle', 0.18, 175), 560);
    },
    /** A soft fire crackle loop while the player stands near a campfire. */
    startCrackle() {
      if (crackleTimer !== null) return;
      crackleTimer = setInterval(() => {
        if (!muted) noise(0.03, 0.05, 3200);
      }, 170);
    },
    stopCrackle() {
      if (crackleTimer !== null) {
        clearInterval(crackleTimer);
        crackleTimer = null;
      }
    },
  };
}
