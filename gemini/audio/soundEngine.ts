/**
 * Procedural Web Audio engine for Sakura Train Station.
 * Completely synthesizes realistic & charming sound effects using Web Audio API nodes.
 * Requires no external audio files or downloads!
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainNode: AudioNode | null = null;
  private isMuted: boolean = false;
  private volume: number = 0.65;

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.isMuted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  /**
   * Nostalgic Japanese Train Whistle (汽笛)
   * Dual harmonic tones (523Hz C5 and 659Hz E5) with smooth envelope and gentle pitch dip
   */
  public playTrainWhistle() {
    const ctx = this.initCtx();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const now = ctx.currentTime;
    const dur = 1.4;

    const mainGain = ctx.createGain();
    mainGain.gain.setValueAtTime(0, now);
    mainGain.gain.linearRampToValueAtTime(0.35, now + 0.15);
    mainGain.gain.setValueAtTime(0.35, now + dur - 0.3);
    mainGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    const freqs = [523.25, 659.25, 783.99]; // C5, E5, G5 chord
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq * 0.98, now);
      osc.frequency.linearRampToValueAtTime(freq, now + 0.1);
      osc.frequency.linearRampToValueAtTime(freq * 0.99, now + dur);

      const amp = idx === 0 ? 0.7 : 0.4;
      gain.gain.setValueAtTime(amp, now);

      osc.connect(gain);
      gain.connect(mainGain);

      osc.start(now);
      osc.stop(now + dur);
    });

    mainGain.connect(this.masterGain);
  }

  /**
   * Japanese Railroad Crossing Bell (踏切カンカン音)
   * Alternating metallic gong chimes at ~700Hz and ~750Hz
   */
  public playCrossingBell(count = 4) {
    const ctx = this.initCtx();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const now = ctx.currentTime;
    const freqs = [700, 755];

    for (let i = 0; i < count; i++) {
      const strikeTime = now + i * 0.45;
      const freq = freqs[i % 2];

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, strikeTime);

      gain.gain.setValueAtTime(0.28, strikeTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, strikeTime + 0.38);

      // Add high metallic overtone
      const harmOsc = ctx.createOscillator();
      const harmGain = ctx.createGain();
      harmOsc.type = "triangle";
      harmOsc.frequency.setValueAtTime(freq * 2.8, strikeTime);
      harmGain.gain.setValueAtTime(0.08, strikeTime);
      harmGain.gain.exponentialRampToValueAtTime(0.0001, strikeTime + 0.15);

      osc.connect(gain);
      gain.connect(this.masterGain);

      harmOsc.connect(harmGain);
      harmGain.connect(this.masterGain);

      osc.start(strikeTime);
      osc.stop(strikeTime + 0.4);
      harmOsc.start(strikeTime);
      harmOsc.stop(strikeTime + 0.2);
    }
  }

  /**
   * Cute cat meow sound (三花猫小咪叫声)
   * Formant sweep mimicking a kitten "myeoow~"
   */
  public playCatMeow() {
    const ctx = this.initCtx();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const now = ctx.currentTime;
    const dur = 0.55;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    // Pitch rises then softly falls
    osc.frequency.setValueAtTime(450, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(400, now + dur);

    // Formant filter simulating "nyan" mouth shape
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.15);
    filter.frequency.exponentialRampToValueAtTime(1100, now + dur);
    filter.Q.value = 4.5;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.08);
    gain.gain.setValueAtTime(0.2, now + dur - 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + dur);
  }

  /**
   * Vending machine coin clink & can drop sound
   */
  public playCoinAndCanDrop() {
    const ctx = this.initCtx();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const now = ctx.currentTime;

    // 1. Coin clink (high metallic chime)
    const coinOsc = ctx.createOscillator();
    const coinGain = ctx.createGain();
    coinOsc.type = "sine";
    coinOsc.frequency.setValueAtTime(2400, now);
    coinOsc.frequency.exponentialRampToValueAtTime(3200, now + 0.08);
    coinGain.gain.setValueAtTime(0.2, now);
    coinGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    coinOsc.connect(coinGain);
    coinGain.connect(this.masterGain);
    coinOsc.start(now);
    coinOsc.stop(now + 0.2);

    // 2. Can drop thud at now + 0.4s
    const dropTime = now + 0.38;
    const dropOsc = ctx.createOscillator();
    const dropGain = ctx.createGain();
    dropOsc.type = "triangle";
    dropOsc.frequency.setValueAtTime(120, dropTime);
    dropOsc.frequency.exponentialRampToValueAtTime(50, dropTime + 0.18);
    dropGain.gain.setValueAtTime(0.35, dropTime);
    dropGain.gain.exponentialRampToValueAtTime(0.001, dropTime + 0.25);
    dropOsc.connect(dropGain);
    dropGain.connect(this.masterGain);
    dropOsc.start(dropTime);
    dropOsc.stop(dropTime + 0.26);

    // 3. Metallic rattle
    const rattleOsc = ctx.createOscillator();
    const rattleGain = ctx.createGain();
    rattleOsc.type = "square";
    rattleOsc.frequency.setValueAtTime(650, dropTime + 0.05);
    rattleGain.gain.setValueAtTime(0.12, dropTime + 0.05);
    rattleGain.gain.exponentialRampToValueAtTime(0.001, dropTime + 0.22);
    rattleOsc.connect(rattleGain);
    rattleGain.connect(this.masterGain);
    rattleOsc.start(dropTime + 0.05);
    rattleOsc.stop(dropTime + 0.23);
  }

  /**
   * Serene Japanese wind chime (风铃)
   * High crystalline pure bell strikes
   */
  public playWindChime() {
    const ctx = this.initCtx();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const now = ctx.currentTime;
    const pentatonic = [1318.51, 1567.98, 1760.0, 2093.0, 2349.32]; // E6, G6, A6, C7, D7
    const count = 3;

    for (let i = 0; i < count; i++) {
      const strike = now + i * 0.12 + Math.random() * 0.08;
      const freq = pentatonic[Math.floor(Math.random() * pentatonic.length)];

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, strike);

      gain.gain.setValueAtTime(0.15, strike);
      gain.gain.exponentialRampToValueAtTime(0.0001, strike + 1.2);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(strike);
      osc.stop(strike + 1.3);
    }
  }

  /**
   * Train rail rhythmic click-clack sound (车轮轨缝声)
   */
  public playRailClickClack() {
    const ctx = this.initCtx();
    if (!ctx || !this.masterGain || this.isMuted) return;

    const now = ctx.currentTime;
    const beats = [0, 0.08, 0.28, 0.36]; // classic "ta-ta... ta-ta" rhythm
    beats.forEach((t) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(80, now + t);
      osc.frequency.exponentialRampToValueAtTime(35, now + t + 0.06);

      gain.gain.setValueAtTime(0.16, now + t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.07);

      osc.connect(gain);
      gain.connect(this.masterGain!);

      osc.start(now + t);
      osc.stop(now + t + 0.08);
    });
  }
}

export const soundEngine = new SoundEngine();
