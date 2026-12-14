// Microphone: lets the child *call* the dinosaurs. We only measure loudness
// (no recording, nothing leaves the device, no speech recognition): when the
// level jumps well above the room's background noise, onCall() fires.
export class Mic {
  constructor(onCall) {
    this.onCall = onCall;
    this.active = false;
    this.level = 0; // 0..1 smoothed, for the UI meter
    this.floor = 0.02;
    this.cool = 0;
    this.stream = null;
  }

  get supported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }

  /** Ask for the microphone. Resolves true when listening. Needs a user gesture + https. */
  async start(ctx) {
    if (this.active) return true;
    if (!this.supported || !ctx) return false;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    } catch { return false; }
    this.src = ctx.createMediaStreamSource(this.stream);
    this.an = ctx.createAnalyser();
    this.an.fftSize = 1024;
    this.buf = new Float32Array(this.an.fftSize);
    this.src.connect(this.an); // not connected to the speakers → no feedback
    this.active = true;
    this.hold = 0;
    return true;
  }

  stop() {
    this.active = false;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.src?.disconnect();
    this.stream = null; this.level = 0;
  }

  /** Call every frame. `muted` = ignore input (e.g. while a dino is roaring through the speaker). */
  update(dt, muted = false) {
    if (!this.active) return;
    this.an.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) sum += this.buf[i] * this.buf[i];
    const rms = Math.sqrt(sum / this.buf.length);
    this.level += (Math.min(1, rms * 5) - this.level) * Math.min(1, dt * 12);
    this.cool -= dt;
    if (muted) { this.hold = 0; return; }
    // adaptive noise floor: follows quiet moments slowly, loud ones hardly at all
    this.floor += (rms - this.floor) * dt * (rms < this.floor ? 2 : 0.05);
    const loud = rms > Math.max(0.06, this.floor * 3.5);
    this.hold = loud ? this.hold + dt : 0;
    if (this.hold > 0.12 && this.cool < 0) { this.cool = 2.5; this.hold = 0; this.onCall(Math.min(1, rms * 4)); }
  }
}
