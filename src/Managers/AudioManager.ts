import { AUDIO_CONFIG } from "../Configs/Audio";
import { BaseManager } from "../Core/BaseManager";
import { RarityTier, SoundClass } from "../Core/Types";
import { RARITIES } from "../Data/Rarity";
import { BgmManager } from "./BgmManager";

export class AudioManager extends BaseManager {
  private ctx: AudioContext | null = null;
  private noise_buffer: AudioBuffer | null = null;
  private pink_buffer: AudioBuffer | null = null;
  private bgm_manager: BgmManager;
  private muted = false;
  private last_crumble_at = 0;
  private last_avalanche_at = 0;
  private last_water_at = 0;
  private last_splash_at = 0;
  private last_drone_at = 0;
  private last_collapse_at = 0;

  constructor(bgm_manager: BgmManager) {
    super();
    this.bgm_manager = bgm_manager;
  }

  public set_muted(muted: boolean): void {
    this.muted = muted;
    this.bgm_manager.set_muted(muted);
  }

  public is_muted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.create_noise_buffers();
      this.bgm_manager.attach(this.ctx, this.noise_buffer);
      this.bgm_manager.set_muted(this.muted);
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx
        .resume()
        .then(() => {
          this.bgm_manager.on_resume();
        })
        .catch(() => {});
    } else if (this.ctx) {
      this.bgm_manager.on_resume();
    }
  }

  public start_bgm(layer_index: number): void {
    this.unlock();
    this.bgm_manager.start(layer_index);
  }

  public set_bgm_layer(layer_index: number): void {
    this.bgm_manager.set_layer(layer_index);
  }

  private create_noise_buffers(): void {
    if (!this.ctx) return;
    const sample_rate = this.ctx.sampleRate;
    const length = Math.floor(sample_rate * AUDIO_CONFIG.noise_buffer_duration_sec);

    const white = this.ctx.createBuffer(1, length, sample_rate);
    const w_data = white.getChannelData(0);
    for (let i = 0; i < length; i++) {
      w_data[i] = Math.random() * 2 - 1;
    }
    this.noise_buffer = white;

    const pink = this.ctx.createBuffer(1, length, sample_rate);
    const p_data = pink.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      p_data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    this.pink_buffer = pink;
  }

  public play_block_crumble(
    sound_class: SoundClass,
    shattered_count: number,
    is_drone = false
  ): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.noise_buffer || !this.pink_buffer) return;

    const now = this.ctx.currentTime;
    if (is_drone) {
      if (now - this.last_drone_at < AUDIO_CONFIG.min_gap_drone_sec) return;
      this.last_drone_at = now;
    } else {
      if (now - this.last_crumble_at < AUDIO_CONFIG.min_gap_crumble_sec) return;
      this.last_crumble_at = now;
    }

    const vol_scale = is_drone ? 0.24 : 1.0;
    const intensity = Math.min(
      1.35,
      0.55 + Math.sqrt(Math.max(1, shattered_count)) * 0.14
    );

    if (sound_class === "sand") {
      this.trigger_noise_burst(
        this.pink_buffer,
        now,
        0.09,
        1750 + Math.random() * 550,
        1.3,
        0.2 * intensity * vol_scale,
        "bandpass"
      );
      this.trigger_noise_burst(
        this.noise_buffer,
        now + 0.015,
        0.065,
        3400 + Math.random() * 900,
        1.8,
        0.09 * intensity * vol_scale,
        "highpass"
      );
    } else if (sound_class === "gravel") {
      this.trigger_noise_burst(
        this.pink_buffer,
        now,
        0.11,
        880 + Math.random() * 340,
        1.5,
        0.24 * intensity * vol_scale,
        "bandpass"
      );
      const knocks = is_drone ? 1 : Math.min(3, 1 + Math.floor(shattered_count / 4));
      for (let i = 0; i < knocks; i++) {
        const t = now + i * (0.022 + Math.random() * 0.018);
        this.trigger_osc_knock(
          t,
          260 + Math.random() * 240,
          110 + Math.random() * 60,
          0.04,
          0.11 * vol_scale,
          "triangle"
        );
      }
    } else if (sound_class === "dirt") {
      this.trigger_osc_knock(
        now,
        145 + Math.random() * 35,
        52,
        0.075,
        0.22 * vol_scale,
        "sine"
      );
      this.trigger_noise_burst(
        this.pink_buffer,
        now + 0.006,
        0.085,
        760 + Math.random() * 280,
        1.2,
        0.22 * intensity * vol_scale,
        "bandpass"
      );
    } else if (sound_class === "stone") {
      const pitch = 1520 + Math.random() * 520;
      this.trigger_osc_knock(now, pitch, pitch * 0.86, 0.055, 0.11 * vol_scale, "triangle");
      this.trigger_osc_knock(
        now,
        130 + Math.random() * 30,
        48,
        0.065,
        0.18 * vol_scale,
        "sine"
      );
      if (shattered_count > 0) {
        this.trigger_noise_burst(
          this.noise_buffer,
          now + 0.01,
          0.095,
          1350 + Math.random() * 500,
          1.4,
          0.2 * intensity * vol_scale,
          "bandpass"
        );
        this.trigger_osc_knock(
          now + 0.024,
          420 + Math.random() * 200,
          190,
          0.045,
          0.09 * vol_scale,
          "square"
        );
      }
    } else if (sound_class === "obsidian") {
      const pitch = 2150 + Math.random() * 650;
      this.trigger_osc_knock(now, pitch, pitch * 0.94, 0.08, 0.11 * vol_scale, "sine");
      this.trigger_osc_knock(
        now,
        pitch * 1.48,
        pitch * 1.42,
        0.06,
        0.065 * vol_scale,
        "triangle"
      );
      this.trigger_osc_knock(now, 96, 36, 0.085, 0.22 * vol_scale, "sine");
      if (shattered_count > 0) {
        this.trigger_noise_burst(
          this.noise_buffer,
          now + 0.008,
          0.11,
          2400 + Math.random() * 800,
          1.7,
          0.18 * intensity * vol_scale,
          "bandpass"
        );
      }
    } else if (sound_class === "seal") {
      this.trigger_osc_knock(now, 118, 62, 0.16, 0.25 * vol_scale, "triangle");
      this.trigger_osc_knock(now, 236, 224, 0.14, 0.08 * vol_scale, "sine");
    }
  }

  public play_avalanche_trickle(count: number, is_gravel: boolean): void {
    if (this.muted || count < 4) return;
    if (!this.ctx || !this.pink_buffer || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime;
    if (now - this.last_avalanche_at < AUDIO_CONFIG.min_gap_avalanche_sec) return;
    this.last_avalanche_at = now;

    const gain = Math.min(0.11, 0.02 + count * 0.0014);
    const freq = is_gravel ? 760 + Math.random() * 320 : 2100 + Math.random() * 750;
    this.trigger_noise_burst(this.pink_buffer, now, 0.07, freq, 1.6, gain, "bandpass");
  }

  public play_water_flow(count: number): void {
    if (this.muted || count < 6) return;
    if (!this.ctx || !this.pink_buffer || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime;
    if (now - this.last_water_at < AUDIO_CONFIG.min_gap_water_sec) return;
    this.last_water_at = now;

    const gain = Math.min(0.09, 0.016 + count * 0.0008);
    this.trigger_noise_burst(
      this.pink_buffer,
      now,
      0.11,
      620 + Math.random() * 300,
      2.2,
      gain,
      "bandpass"
    );
    if (count > 18) {
      this.trigger_osc_knock(
        now + 0.02,
        520 + Math.random() * 220,
        800 + Math.random() * 200,
        0.045,
        gain * 0.42,
        "sine"
      );
    }
  }

  public play_water_splash(intensity = 1.0): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.pink_buffer || !this.noise_buffer) return;

    const now = this.ctx.currentTime;
    if (now - this.last_splash_at < AUDIO_CONFIG.min_gap_splash_sec) return;
    this.last_splash_at = now;

    const power = Math.max(0.35, Math.min(1.5, intensity));

    // Soft plunging splash body (swept bandpass pink noise)
    const src = this.ctx.createBufferSource();
    src.buffer = this.pink_buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.setValueAtTime(1.1, now);
    filter.frequency.setValueAtTime(1450 + power * 380, now);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.24);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.24 * power, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now, Math.random() * 0.3, 0.3);

    // Crisp droplet spray shimmer
    this.trigger_noise_burst(
      this.noise_buffer,
      now + 0.012,
      0.16,
      2600 + Math.random() * 600,
      1.6,
      0.08 * power,
      "bandpass"
    );

    // Rising water droplets / bubble bloops
    const bubbles = power > 0.85 ? 3 : 2;
    for (let i = 0; i < bubbles; i++) {
      const t = now + 0.025 + i * (0.042 + Math.random() * 0.02);
      const base_f = 240 + i * 95 + Math.random() * 70;
      this.trigger_osc_knock(t, base_f, base_f * 2.1, 0.065, 0.065 * power, "sine");
    }
  }

  public play_treasure_collect(rarity: RarityTier): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = RARITIES[rarity].chime_chord;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.048;
      this.trigger_bell(t, freq, 0.22 + idx * 0.04, 0.11);
    });
  }

  public play_sell_coins(item_count: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const clinks = Math.min(8, Math.max(2, Math.ceil(item_count / 2)));
    for (let i = 0; i < clinks; i++) {
      const t = now + i * 0.045;
      const base = 1320 + i * 115 + Math.random() * 60;
      this.trigger_bell(t, base, 0.14, 0.1);
      this.trigger_bell(t + 0.012, base * 1.5, 0.11, 0.06);
    }
  }

  public play_explosion(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.pink_buffer) return;

    const now = this.ctx.currentTime;
    this.trigger_osc_knock(now, 130, 26, 0.38, 0.42, "sine");
    this.trigger_osc_knock(now, 88, 22, 0.34, 0.25, "triangle");
    this.trigger_noise_burst(this.pink_buffer, now, 0.48, 340, 0.7, 0.44, "lowpass");
    this.trigger_noise_burst(this.pink_buffer, now + 0.04, 0.32, 1100, 1.1, 0.2, "bandpass");
  }

  public play_seal_unlock(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.pink_buffer) return;

    const now = this.ctx.currentTime;
    this.trigger_osc_knock(now, 110, 32, 0.45, 0.38, "sine");
    this.trigger_noise_burst(this.pink_buffer, now, 0.55, 520, 0.8, 0.34, "lowpass");
    const fanfare = [392, 523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((f, i) => {
      this.trigger_bell(now + 0.12 + i * 0.065, f, 0.36, 0.12);
    });
  }

  public play_upgrade(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    this.trigger_bell(now, 493.88, 0.14, 0.09);
    this.trigger_bell(now + 0.055, 739.99, 0.19, 0.11);
  }

  public play_seismic_beam(): void {
    if (this.muted) return;
    if (!this.ctx || !this.pink_buffer || this.ctx.state !== "running") return;

    const now = this.ctx.currentTime;
    this.trigger_osc_knock(now, 240, 48, 0.28, 0.22, "sawtooth");
    this.trigger_noise_burst(this.pink_buffer, now, 0.28, 620, 1.1, 0.18, "bandpass");
  }

  public play_torch_place(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.pink_buffer) return;

    const now = this.ctx.currentTime;
    this.trigger_noise_burst(this.pink_buffer, now, 0.12, 1400, 1.0, 0.14, "bandpass");
    this.trigger_osc_knock(now, 210, 320, 0.07, 0.07, "triangle");
  }

  public play_wood_collapse(heavy = false): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.pink_buffer || !this.noise_buffer) return;

    const now = this.ctx.currentTime;
    const min_gap = heavy
      ? AUDIO_CONFIG.min_gap_collapse_heavy_sec
      : AUDIO_CONFIG.min_gap_collapse_light_sec;
    if (now - this.last_collapse_at < min_gap) return;
    this.last_collapse_at = now;

    if (heavy) {
      this.trigger_osc_knock(now, 165 + Math.random() * 35, 42, 0.19, 0.28, "triangle");
      this.trigger_osc_knock(now + 0.015, 440 + Math.random() * 140, 130, 0.07, 0.15, "square");
      this.trigger_noise_burst(
        this.pink_buffer,
        now + 0.01,
        0.24,
        620 + Math.random() * 220,
        1.0,
        0.26,
        "bandpass"
      );
      this.trigger_noise_burst(
        this.noise_buffer,
        now + 0.045,
        0.18,
        1650 + Math.random() * 450,
        1.3,
        0.14,
        "bandpass"
      );
    } else {
      this.trigger_osc_knock(now, 290 + Math.random() * 90, 115, 0.065, 0.12, "triangle");
      this.trigger_noise_burst(
        this.pink_buffer,
        now,
        0.13,
        1350 + Math.random() * 420,
        1.4,
        0.16,
        "bandpass"
      );
    }
  }

  private trigger_noise_burst(
    buffer: AudioBuffer,
    start_time: number,
    duration: number,
    freq: number,
    q: number,
    peak_gain: number,
    type: BiquadFilterType
  ): void {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const offset = Math.random() * Math.max(0.05, buffer.duration - duration - 0.05);

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, start_time);
    filter.Q.setValueAtTime(q, start_time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start_time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak_gain), start_time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    src.start(start_time, offset, duration + 0.02);
  }

  private trigger_osc_knock(
    start_time: number,
    start_freq: number,
    end_freq: number,
    duration: number,
    peak_gain: number,
    type: OscillatorType
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(start_freq, start_time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end_freq), start_time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start_time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak_gain), start_time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(start_time);
    osc.stop(start_time + duration + 0.01);
  }

  private trigger_bell(
    start_time: number,
    freq: number,
    duration: number,
    peak_gain: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start_time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start_time);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak_gain), start_time + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(start_time);
    osc.stop(start_time + duration + 0.01);
  }
}
