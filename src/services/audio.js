// Subtle tactile porcelain/wood clacks synthesized via Web Audio API
export function createAudioService({ isEnabled = () => true } = {}) {
  let audioCtx = null;

  function ensureAudio() {
    if (!isEnabled()) return null;
    if (typeof window === "undefined") return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playClack(pitch = 1, volume = 0.22) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Short filtered noise burst for ceramic/bamboo tile click
    const bufSize = Math.floor(ctx.sampleRate * 0.045);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.16));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1650 * pitch, now);
    bp.Q.setValueAtTime(2.6, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(420 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(160 * pitch, now + 0.032);
    const og = ctx.createGain();
    og.gain.setValueAtTime(volume * 0.45, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(og);
    og.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  function playChime(notes = [523.25, 659.25], step = 0.07) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * step);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + i * step);
      g.gain.linearRampToValueAtTime(0.09, now + i * step + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * step + 0.38);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * step);
      osc.stop(now + i * step + 0.42);
    });
  }

  return { playClack, playChime };
}
