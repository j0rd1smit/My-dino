// Speech: says dinosaur names and facts out loud with the browser's built-in
// speech synthesis (no network, no keys). Quality depends on the device's
// installed voices; if there is no voice for the language we stay silent.
const LANG = { en: ['en-GB', 'en-US', 'en'], nl: ['nl-NL', 'nl-BE', 'nl'] };

export class Speech {
  constructor() {
    this.enabled = true;
    this.lang = 'en';
    this.voices = [];
    this.ok = typeof speechSynthesis !== 'undefined';
    if (this.ok) {
      const load = () => { this.voices = speechSynthesis.getVoices(); };
      load();
      speechSynthesis.addEventListener?.('voiceschanged', load);
    }
  }

  _voice() {
    for (const tag of LANG[this.lang] ?? LANG.en) {
      const exact = this.voices.find((v) => v.lang.replace('_', '-').toLowerCase() === tag.toLowerCase());
      if (exact) return exact;
      const pre = this.voices.find((v) => v.lang.toLowerCase().startsWith(tag.toLowerCase()));
      if (pre) return pre;
    }
    return null;
  }

  /** Speak a sentence. Interrupts whatever was being said. */
  say(text, { rate = 0.88, pitch = 1.08 } = {}) {
    if (!this.ok || !this.enabled || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const v = this._voice();
      if (v) u.voice = v;
      u.lang = v?.lang ?? (LANG[this.lang] ?? LANG.en)[0];
      u.rate = rate; u.pitch = pitch; u.volume = 1;
      speechSynthesis.speak(u);
    } catch { /* speech is a bonus, never an error */ }
  }

  stop() { if (this.ok) try { speechSynthesis.cancel(); } catch { /* ignore */ } }
}
