// Kurze Töne mit der Web Audio API (keine Sounddateien nötig).
let ctx = null;
export const sound = {
  get on() { return localStorage.getItem("sound") !== "off"; },
  toggle() { localStorage.setItem("sound", this.on ? "off" : "on"); return this.on; },
  play(kind) {
    if (!this.on) return;
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    const notes = { right: [660, 880], wrong: [220], record: [523, 659, 784, 1047], badge: [784, 1175] }[kind] || [440];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      const t = ctx.currentTime + i * 0.09;
      o.type = kind === "wrong" ? "triangle" : "sine";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === "wrong" ? 0.25 : 0.16));
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.3);
    });
  }
};
