import { AUDIO_CONFIG } from "../Configs/Audio";
import { BaseManager } from "../Core/BaseManager";
import { BgmThemeDef, LeadVoice } from "../Core/Types";
import { BGM_THEMES } from "../Data/BgmTheme";

function midi_to_freq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class BgmManager extends BaseManager {
  private ctx: AudioContext | null = null;
  private noise_buffer: AudioBuffer | null = null;

  private master_gain: GainNode | null = null;
  private layer_fade_gain: GainNode | null = null;
  private tone_filter: BiquadFilterNode | null = null;
  private delay_node: DelayNode | null = null;
  private delay_wet_gain: GainNode | null = null;

  private started = false;
  private muted = false;
  private active_layer = 0;
  private target_layer = 0;
  private is_fading = false;
  private fade_switch_timer: number | null = null;

  private step_index = 0;
  private next_step_time = 0;
  private scheduler_id: number | null = null;

  public attach(ctx: AudioContext, noise_buffer: AudioBuffer | null): void {
    if (this.ctx === ctx && this.master_gain) {
      this.noise_buffer = noise_buffer;
      return;
    }
    this.ctx = ctx;
    this.noise_buffer = noise_buffer;

    this.layer_fade_gain = ctx.createGain();
    this.layer_fade_gain.gain.setValueAtTime(1.0, ctx.currentTime);

    this.tone_filter = ctx.createBiquadFilter();
    this.tone_filter.type = "lowpass";
    this.tone_filter.frequency.setValueAtTime(
      BGM_THEMES[this.active_layer].filter_freq,
      ctx.currentTime
    );
    this.tone_filter.Q.setValueAtTime(0.6, ctx.currentTime);

    this.master_gain = ctx.createGain();
    this.master_gain.gain.setValueAtTime(0.0001, ctx.currentTime);

    this.delay_node = ctx.createDelay(1.0);
    this.delay_node.delayTime.setValueAtTime(
      BGM_THEMES[this.active_layer].delay_time,
      ctx.currentTime
    );

    const delay_feedback = ctx.createGain();
    delay_feedback.gain.setValueAtTime(AUDIO_CONFIG.bgm_delay_feedback, ctx.currentTime);

    const delay_filter = ctx.createBiquadFilter();
    delay_filter.type = "lowpass";
    delay_filter.frequency.setValueAtTime(AUDIO_CONFIG.bgm_delay_filter_freq, ctx.currentTime);

    this.delay_wet_gain = ctx.createGain();
    this.delay_wet_gain.gain.setValueAtTime(
      BGM_THEMES[this.active_layer].delay_wet,
      ctx.currentTime
    );

    this.layer_fade_gain.connect(this.tone_filter);
    this.tone_filter.connect(this.master_gain);

    this.tone_filter.connect(this.delay_node);
    this.delay_node.connect(delay_filter);
    delay_filter.connect(delay_feedback);
    delay_feedback.connect(this.delay_node);
    delay_filter.connect(this.delay_wet_gain);
    this.delay_wet_gain.connect(this.master_gain);

    this.master_gain.connect(ctx.destination);

    if (this.started) {
      this.apply_mute_gain(0.8);
      this.ensure_scheduler();
    }
  }

  public start(layer_index = 0): void {
    const clamped = Math.max(0, Math.min(BGM_THEMES.length - 1, layer_index));
    this.started = true;
    this.active_layer = clamped;
    this.target_layer = clamped;

    if (this.ctx && this.master_gain) {
      this.apply_layer_tone(clamped);
      this.apply_mute_gain(0.85);
      this.ensure_scheduler();
    }
  }

  public set_muted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master_gain) {
      this.apply_mute_gain(0.25);
    }
  }

  public set_layer(layer_index: number): void {
    const clamped = Math.max(0, Math.min(BGM_THEMES.length - 1, layer_index));
    this.target_layer = clamped;

    if (!this.started) {
      this.active_layer = clamped;
      return;
    }

    if (clamped === this.active_layer && !this.is_fading) return;

    if (!this.ctx || !this.layer_fade_gain) {
      this.active_layer = clamped;
      return;
    }

    if (!this.is_fading) {
      this.is_fading = true;
      const now = this.ctx.currentTime;
      this.layer_fade_gain.gain.cancelScheduledValues(now);
      this.layer_fade_gain.gain.setValueAtTime(
        Math.max(0.001, this.layer_fade_gain.gain.value),
        now
      );
      this.layer_fade_gain.gain.linearRampToValueAtTime(
        0.001,
        now + AUDIO_CONFIG.bgm_fade_out_sec
      );

      if (this.fade_switch_timer !== null) {
        window.clearTimeout(this.fade_switch_timer);
      }
      this.fade_switch_timer = window.setTimeout(() => {
        this.fade_switch_timer = null;
        this.is_fading = false;
        this.active_layer = this.target_layer;
        this.step_index = 0;

        if (this.ctx && this.layer_fade_gain) {
          const t = this.ctx.currentTime;
          this.next_step_time = t + 0.06;
          this.apply_layer_tone(this.active_layer);
          this.layer_fade_gain.gain.cancelScheduledValues(t);
          this.layer_fade_gain.gain.setValueAtTime(0.001, t);
          this.layer_fade_gain.gain.linearRampToValueAtTime(
            1.0,
            t + AUDIO_CONFIG.bgm_fade_in_sec
          );
        }
      }, AUDIO_CONFIG.bgm_fade_switch_ms);
    }
  }

  public on_resume(): void {
    if (!this.started || !this.ctx) return;
    this.apply_mute_gain(0.75);
    this.ensure_scheduler();
  }

  public override destroy(): void {
    if (this.scheduler_id !== null) {
      window.clearInterval(this.scheduler_id);
      this.scheduler_id = null;
    }
    if (this.fade_switch_timer !== null) {
      window.clearTimeout(this.fade_switch_timer);
      this.fade_switch_timer = null;
    }
    super.destroy();
  }

  private apply_mute_gain(fade_sec: number): void {
    if (!this.ctx || !this.master_gain) return;
    const now = this.ctx.currentTime;
    const target =
      this.muted || !this.started ? 0.0001 : AUDIO_CONFIG.bgm_master_volume;
    this.master_gain.gain.cancelScheduledValues(now);
    this.master_gain.gain.setValueAtTime(
      Math.max(0.0001, this.master_gain.gain.value),
      now
    );
    this.master_gain.gain.linearRampToValueAtTime(target, now + fade_sec);
  }

  private apply_layer_tone(layer_idx: number): void {
    if (!this.ctx) return;
    const theme = BGM_THEMES[layer_idx] ?? BGM_THEMES[0];
    const now = this.ctx.currentTime;
    if (this.tone_filter) {
      this.tone_filter.frequency.setTargetAtTime(theme.filter_freq, now, 0.25);
    }
    if (this.delay_wet_gain) {
      this.delay_wet_gain.gain.setTargetAtTime(theme.delay_wet, now, 0.25);
    }
    if (this.delay_node) {
      this.delay_node.delayTime.setTargetAtTime(theme.delay_time, now, 0.25);
    }
  }

  private ensure_scheduler(): void {
    if (!this.ctx) return;
    if (this.next_step_time < this.ctx.currentTime) {
      this.next_step_time = this.ctx.currentTime + 0.08;
    }
    if (this.scheduler_id !== null) return;

    this.scheduler_id = window.setInterval(() => {
      this.schedule_ahead();
    }, AUDIO_CONFIG.bgm_scheduler_interval_ms);
  }

  private schedule_ahead(): void {
    if (!this.ctx || !this.layer_fade_gain || !this.started) return;
    if (this.ctx.state !== "running") return;

    if (this.next_step_time < this.ctx.currentTime - 0.35) {
      this.next_step_time = this.ctx.currentTime + 0.06;
    }

    while (this.next_step_time < this.ctx.currentTime + AUDIO_CONFIG.bgm_lookahead_sec) {
      const theme = BGM_THEMES[this.active_layer] ?? BGM_THEMES[0];
      const step_dur = 60 / theme.bpm / 2;

      if (!this.muted) {
        this.schedule_step(theme, this.step_index, this.next_step_time, step_dur);
      }

      this.next_step_time += step_dur;
      this.step_index = (this.step_index + 1) % 32;
    }
  }

  private schedule_step(
    theme: BgmThemeDef,
    step: number,
    time: number,
    step_dur: number
  ): void {
    if (!this.ctx || !this.layer_fade_gain) return;

    if (step % 8 === 0) {
      const chord = theme.chords[Math.floor(step / 8) % theme.chords.length];
      if (chord) {
        const chord_dur = step_dur * 8.1;
        for (const note of chord) {
          this.play_pad_voice(midi_to_freq(note), time, chord_dur, 0.052);
        }
      }
    }

    const bass_note = theme.bass[step];
    if (bass_note !== null && bass_note !== undefined) {
      this.play_bass_voice(midi_to_freq(bass_note), time, step_dur * 3.4, 0.2);
    }

    const arp_note = theme.arp[step];
    if (arp_note !== null && arp_note !== undefined) {
      this.play_arp_voice(
        midi_to_freq(arp_note),
        time,
        step_dur * 1.9,
        0.075,
        theme.lead_voice
      );
    }

    const lead_note = theme.lead[step];
    if (lead_note !== null && lead_note !== undefined) {
      this.play_lead_voice(
        midi_to_freq(lead_note),
        time,
        step_dur * 2.4,
        theme.lead_voice
      );
    }

    const pulse_amt = theme.pulse[step] ?? 0;
    if (pulse_amt > 0 && this.noise_buffer) {
      const deep =
        theme.lead_voice === "stone_organ" ||
        theme.lead_voice === "volcanic" ||
        theme.lead_voice === "hell_organ";
      this.play_soft_pulse(time, pulse_amt * 0.045, deep);
    }
  }

  private play_pad_voice(
    freq: number,
    start_time: number,
    duration: number,
    peak_gain: number
  ): void {
    if (!this.ctx || !this.layer_fade_gain) return;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start_time);

    const gain = this.ctx.createGain();
    const attack = Math.min(0.65, duration * 0.3);
    const release = Math.min(0.75, duration * 0.35);
    gain.gain.setValueAtTime(0.0001, start_time);
    gain.gain.linearRampToValueAtTime(peak_gain, start_time + attack);
    gain.gain.setValueAtTime(peak_gain * 0.88, start_time + duration - release);
    gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);

    osc.connect(gain);
    gain.connect(this.layer_fade_gain);
    osc.start(start_time);
    osc.stop(start_time + duration + 0.04);
  }

  private play_bass_voice(
    freq: number,
    start_time: number,
    duration: number,
    peak_gain: number
  ): void {
    if (!this.ctx || !this.layer_fade_gain) return;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start_time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(340, start_time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start_time);
    gain.gain.linearRampToValueAtTime(peak_gain, start_time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.layer_fade_gain);
    osc.start(start_time);
    osc.stop(start_time + duration + 0.04);
  }

  private play_arp_voice(
    freq: number,
    start_time: number,
    duration: number,
    peak_gain: number,
    voice: LeadVoice
  ): void {
    if (!this.ctx || !this.layer_fade_gain) return;
    const osc = this.ctx.createOscillator();
    osc.type = voice === "crystal" || voice === "celestial" ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, start_time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start_time);
    gain.gain.linearRampToValueAtTime(peak_gain, start_time + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);

    osc.connect(gain);
    gain.connect(this.layer_fade_gain);
    osc.start(start_time);
    osc.stop(start_time + duration + 0.03);
  }

  private play_lead_voice(
    freq: number,
    start_time: number,
    duration: number,
    voice: LeadVoice
  ): void {
    if (!this.ctx || !this.layer_fade_gain) return;

    if (voice === "oud") {
      this.trigger_melodic_osc(freq, start_time, duration * 0.9, 0.145, "triangle", 0.012);
      this.trigger_melodic_osc(freq * 2, start_time, duration * 0.25, 0.032, "sine", 0.006);
    } else if (voice === "marimba") {
      this.trigger_melodic_osc(freq, start_time, duration * 0.65, 0.16, "sine", 0.008);
      this.trigger_melodic_osc(freq * 3, start_time, duration * 0.12, 0.025, "sine", 0.004);
    } else if (voice === "crystal") {
      this.trigger_melodic_osc(freq, start_time, duration * 1.25, 0.125, "sine", 0.01);
      this.trigger_melodic_osc(freq * 2, start_time, duration * 0.65, 0.038, "triangle", 0.012);
    } else if (voice === "stone_organ") {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, start_time);
      const filt = this.ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(920, start_time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start_time);
      gain.gain.linearRampToValueAtTime(0.085, start_time + 0.045);
      gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration * 1.05);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.layer_fade_gain);
      osc.start(start_time);
      osc.stop(start_time + duration * 1.1);
      this.trigger_melodic_osc(freq * 0.5, start_time, duration * 0.9, 0.06, "sine", 0.03);
    } else if (voice === "volcanic") {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, start_time);
      const filt = this.ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(1400, start_time);
      filt.frequency.exponentialRampToValueAtTime(340, start_time + duration * 0.85);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start_time);
      gain.gain.linearRampToValueAtTime(0.095, start_time + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.layer_fade_gain);
      osc.start(start_time);
      osc.stop(start_time + duration + 0.04);
    } else if (voice === "sonar") {
      this.trigger_melodic_osc(freq, start_time, duration * 1.65, 0.135, "sine", 0.025);
      this.trigger_melodic_osc(freq * 2, start_time + 0.02, duration * 0.7, 0.026, "sine", 0.03);
    } else if (voice === "void_bell") {
      this.trigger_melodic_osc(freq, start_time, duration * 1.75, 0.115, "sine", 0.04);
      this.trigger_melodic_osc(freq * 2.5, start_time + 0.02, duration * 0.65, 0.024, "triangle", 0.03);
    } else if (voice === "anomaly") {
      this.trigger_melodic_osc(freq, start_time, duration * 1.15, 0.105, "triangle", 0.02);
      this.trigger_melodic_osc(freq * 1.006, start_time, duration * 1.15, 0.065, "sine", 0.035);
      this.trigger_melodic_osc(freq * 2, start_time + 0.015, duration * 0.45, 0.025, "sine", 0.02);
    } else if (voice === "hell_organ") {
      const osc = this.ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, start_time);
      const filt = this.ctx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(1150, start_time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start_time);
      gain.gain.linearRampToValueAtTime(0.095, start_time + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration * 1.15);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.layer_fade_gain);
      osc.start(start_time);
      osc.stop(start_time + duration * 1.2);
      this.trigger_melodic_osc(freq * 0.5, start_time, duration * 1.05, 0.075, "triangle", 0.03);
    } else {
      this.trigger_melodic_osc(freq, start_time, duration * 1.45, 0.115, "sine", 0.02);
      this.trigger_melodic_osc(freq * 1.5, start_time + 0.015, duration * 0.9, 0.032, "sine", 0.025);
    }
  }

  private trigger_melodic_osc(
    freq: number,
    start_time: number,
    duration: number,
    peak_gain: number,
    type: OscillatorType,
    attack: number
  ): void {
    if (!this.ctx || !this.layer_fade_gain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start_time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start_time);
    gain.gain.linearRampToValueAtTime(peak_gain, start_time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);

    osc.connect(gain);
    gain.connect(this.layer_fade_gain);
    osc.start(start_time);
    osc.stop(start_time + duration + 0.03);
  }

  private play_soft_pulse(
    start_time: number,
    peak_gain: number,
    deep_stone: boolean
  ): void {
    if (!this.ctx || !this.layer_fade_gain || !this.noise_buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise_buffer;
    const dur = deep_stone ? 0.06 : 0.035;

    const filter = this.ctx.createBiquadFilter();
    filter.type = deep_stone ? "lowpass" : "bandpass";
    filter.frequency.setValueAtTime(deep_stone ? 420 : 3200, start_time);
    filter.Q.setValueAtTime(1.5, start_time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start_time);
    gain.gain.linearRampToValueAtTime(peak_gain, start_time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start_time + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.layer_fade_gain);
    src.start(start_time, Math.random() * 0.5, dur + 0.02);
  }
}
