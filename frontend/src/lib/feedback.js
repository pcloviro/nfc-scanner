let ctx;

const beep = (freq, dur, delay = 0) => {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.value = freq;
    g.gain.value = 0.06;
    o.connect(g);
    g.connect(ctx.destination);
    const t = ctx.currentTime + delay;
    o.start(t);
    o.stop(t + dur);
  } catch {
    /* audio not available */
  }
};

export const feedback = (kind = "ok") => {
  const vib = { ok: [80, 40, 80], error: [300, 80, 300], scan: [60] }[kind];
  if (navigator.vibrate) navigator.vibrate(vib);
  if (kind === "error") { beep(220, 0.25); beep(160, 0.3, 0.28); }
  else if (kind === "scan") beep(1320, 0.08);
  else { beep(880, 0.09); beep(1320, 0.12, 0.11); }
};
