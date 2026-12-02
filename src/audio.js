class SoundManager {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.buffers = {};
    this.lastPlayed = {};
    this.files = {
      click: 'assets/audio/buton_tik.wav',
      joker: 'assets/audio/joker_oynama.wav',
      dice: 'assets/audio/zar_carpma.wav',
      card: 'assets/audio/kart_cekme.wav',
    };
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this._preloadAll();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  async _preloadAll() {
    for (const [key, url] of Object.entries(this.files)) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        this.buffers[key] = await this.ctx.decodeAudioData(arr);
      } catch {
        // Ignore audio decode errors on restricted browsers
      }
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  _canPlay(key, minGapMs = 60) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    if (now - (this.lastPlayed[key] || 0) < minGapMs) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  playSample(key, volume = 0.55, minGapMs = 70) {
    if (!this._canPlay(key, minGapMs)) return;
    const buf = this.buffers[key];
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.buffer = buf;
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(0);
  }

  _tone(freq, endFreq, dur, type = 'triangle', vol = 0.12, key = 'tone', gap = 55) {
    if (!this._canPlay(key, gap)) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  click() { this.playSample('click', 0.45, 45); }
  joker() { this.playSample('joker', 0.55, 120); }
  dice() { this.playSample('dice', 0.55, 120); }
  card() { this.playSample('card', 0.45, 90); }

  build() {
    this._tone(160, 82, 0.14, 'triangle', 0.18, 'build', 80);
    setTimeout(() => this._tone(340, 520, 0.11, 'sine', 0.1, 'build_hi', 40), 40);
  }

  upgrade() {
    this._tone(380, 620, 0.14, 'triangle', 0.14, 'upg', 80);
    setTimeout(() => this._tone(580, 880, 0.18, 'sine', 0.12, 'upg2', 40), 70);
  }

  sell() {
    this._tone(640, 420, 0.14, 'sine', 0.12, 'sell', 80);
  }

  hit(kind = 'normal') {
    if (kind === 'frost') {
      this._tone(920, 420, 0.08, 'sine', 0.06, 'hit_frost', 85);
    } else if (kind === 'poison') {
      this._tone(240, 140, 0.09, 'sawtooth', 0.04, 'hit_poison', 95);
    } else if (kind === 'oracle') {
      this._tone(540, 760, 0.07, 'sine', 0.05, 'hit_oracle', 85);
    } else {
      this._tone(190, 95, 0.06, 'triangle', 0.07, 'hit_norm', 70);
    }
  }

  explosion() {
    this._tone(130, 32, 0.35, 'sawtooth', 0.2, 'boom', 120);
  }

  bossHorn() {
    this._tone(110, 92, 0.55, 'sawtooth', 0.14, 'horn', 400);
  }

  gateHit() {
    this._tone(120, 48, 0.25, 'square', 0.14, 'gate', 180);
  }

  victory() {
    this._tone(392, 523, 0.22, 'triangle', 0.16, 'vic1', 100);
    setTimeout(() => this._tone(523, 659, 0.32, 'triangle', 0.16, 'vic2', 50), 150);
  }

  defeat() {
    this._tone(220, 110, 0.45, 'sawtooth', 0.14, 'def1', 100);
  }

  heroMove() {
    this._tone(320, 460, 0.08, 'sine', 0.08, 'hmove', 90);
  }

  heroSkill() {
    this._tone(480, 180, 0.28, 'sawtooth', 0.16, 'hskill', 200);
    setTimeout(() => this._tone(660, 990, 0.18, 'triangle', 0.11, 'hskill2', 50), 40);
  }

  levelUp() {
    this._tone(523, 784, 0.2, 'triangle', 0.15, 'lvl1', 200);
    setTimeout(() => this._tone(784, 1046, 0.26, 'sine', 0.14, 'lvl2', 50), 90);
  }

  combo() {
    this._tone(620, 930, 0.12, 'sine', 0.09, 'combo', 140);
  }

  shoot(typeId) {
    if (typeId === 'archer') this._tone(480, 260, 0.045, 'triangle', 0.035, 'sh_a', 95);
    else if (typeId === 'mage') this._tone(720, 420, 0.06, 'sine', 0.035, 'sh_m', 110);
    else if (typeId === 'frost') this._tone(980, 620, 0.06, 'sine', 0.03, 'sh_f', 130);
    else if (typeId === 'artillery') this._tone(140, 65, 0.11, 'sawtooth', 0.06, 'sh_art', 160);
  }
}

export const sfx = new SoundManager();
