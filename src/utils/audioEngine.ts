// Studio-grade Web Audio synthesizer for Cadência
// Features: 3 expressive timbres (Rhodes Vintage, Acoustic Grand, Nylon Bossa),
// velocity & register-aware harmonics, stereo voice spread, procedural room reverb,
// soft analog saturation, master dynamics compressor, and woody clave metronome.

export type SoundPreset = 'rhodes' | 'grand' | 'nylon';

const SOUND_PRESET_STORAGE_KEY = 'cadencia_sound_preset_v1';

interface MasterBus {
  ctx: AudioContext;
  dryInput: GainNode;
  wetInput: GainNode;
  masterGain: GainNode;
}

interface ActiveVoice {
  gain: GainNode;
  stopAt: number;
}

let sharedAudioCtx: AudioContext | null = null;
let sharedMasterBus: MasterBus | null = null;
const activeVoices = new Set<ActiveVoice>();
let currentPreset: SoundPreset = (() => {
  try {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(SOUND_PRESET_STORAGE_KEY) : null;
    if (saved === 'rhodes' || saved === 'grand' || saved === 'nylon') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'rhodes';
})();

export function getSoundPreset(): SoundPreset {
  return currentPreset;
}

export function setSoundPreset(preset: SoundPreset): void {
  currentPreset = preset;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SOUND_PRESET_STORAGE_KEY, preset);
    }
  } catch {
    // ignore storage access issues
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function getAudioCurrentTime(): number | null {
  const ctx = getAudioContext();
  return ctx ? ctx.currentTime : null;
}

function createRoomImpulse(ctx: AudioContext, durationSec = 1.15, decay = 3.2): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  const fadeSamples = Math.floor(ctx.sampleRate * 0.015);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      const fadeIn = i < fadeSamples ? i / fadeSamples : 1;
      const white = Math.random() * 2 - 1;
      // Subtle one-pole lowpass so the room tail stays warm and woody
      lp = lp * 0.58 + white * 0.42;
      data[i] = lp * env * fadeIn * 0.65;
    }
  }
  return impulse;
}

function createWarmthCurve(): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const drive = 1.35;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

function getMasterBus(): MasterBus | null {
  const ctx = getAudioContext();
  if (!ctx) return null;

  if (sharedMasterBus && sharedMasterBus.ctx === ctx) {
    return sharedMasterBus;
  }

  const dryInput = ctx.createGain();
  dryInput.gain.value = 0.88;

  const wetInput = ctx.createGain();
  wetInput.gain.value = 0.24;

  const convolver = ctx.createConvolver();
  convolver.buffer = createRoomImpulse(ctx, 1.15, 3.2);

  const reverbTone = ctx.createBiquadFilter();
  reverbTone.type = 'lowpass';
  reverbTone.frequency.value = 2600;

  const shaper = ctx.createWaveShaper();
  shaper.curve = createWarmthCurve();
  shaper.oversample = '2x';

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 12;
  compressor.ratio.value = 3.2;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.16;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.92;

  dryInput.connect(shaper);
  wetInput.connect(convolver);
  convolver.connect(reverbTone);
  reverbTone.connect(shaper);

  shaper.connect(compressor);
  compressor.connect(masterGain);
  masterGain.connect(ctx.destination);

  sharedMasterBus = { ctx, dryInput, wetInput, masterGain };
  return sharedMasterBus;
}

function registerVoice(gain: GainNode, stopAt: number): void {
  const now = gain.context.currentTime;
  activeVoices.forEach((v) => {
    if (v.stopAt <= now) activeVoices.delete(v);
  });
  activeVoices.add({ gain, stopAt });
}

export function stopAllAudio(): void {
  const ctx = sharedAudioCtx;
  if (!ctx) return;
  const now = ctx.currentTime;
  activeVoices.forEach((v) => {
    try {
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setValueAtTime(Math.max(0.0001, v.gain.gain.value), now);
      v.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    } catch {
      // ignore already stopped voices
    }
  });
  activeVoices.clear();
}

function triggerPluckNoiseBurst(
  ctx: AudioContext,
  dest: AudioNode,
  startTime: number,
  centerFreq: number,
  peak: number,
  lengthSec: number
): void {
  const sampleCount = Math.max(32, Math.floor(ctx.sampleRate * lengthSec));
  const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 2.2);
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(centerFreq, startTime);
  filter.Q.setValueAtTime(1.4, startTime);

  const g = ctx.createGain();
  g.gain.setValueAtTime(peak, startTime);
  g.gain.exponentialRampToValueAtTime(0.0001, startTime + lengthSec);

  src.connect(filter);
  filter.connect(g);
  g.connect(dest);
  src.start(startTime);
  src.stop(startTime + lengthSec + 0.01);
}

export function playNotes(
  midiNotes: number[],
  durationSec = 1.05,
  delaySec = 0,
  gainScale = 1
): void {
  if (!midiNotes || midiNotes.length === 0) return;
  const bus = getMasterBus();
  if (!bus) return;
  const { ctx, dryInput, wetInput } = bus;

  const baseStart = ctx.currentTime + Math.max(0, delaySec);
  const voiceCount = Math.max(1, midiNotes.length);
  const clampedDuration = Math.max(0.12, durationSec);
  const strumStep =
    currentPreset === 'nylon'
      ? clampedDuration < 0.35
        ? 0.008
        : 0.02
      : clampedDuration < 0.35
      ? 0.006
      : 0.013;

  // Gentle polyphonic scaling so dense 6-note voicings stay balanced with single keys
  const basePeak = Math.min(0.28, (0.36 / Math.pow(voiceCount, 0.55)) * gainScale);

  midiNotes.forEach((midi, idx) => {
    const startTime = baseStart + idx * strumStep;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const registerNorm = Math.max(0, Math.min(1, (midi - 36) / 59)); // 0 (C2) -> 1 (B6)
    // Lower bass strings sustain slightly warmer; upper notes taper gracefully
    const registerScale = 1.06 - registerNorm * 0.22;
    const peakGain = basePeak * registerScale;

    // Gentle stereo spread across the keyboard
    const panValue = Math.max(-0.42, Math.min(0.42, (midi - 62) / 36));
    const panner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(panValue, startTime);
      panner.connect(dryInput);
      panner.connect(wetInput);
    }
    const outputNode: AudioNode = panner || dryInput;

    const voiceGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const releaseSec = Math.min(0.26, clampedDuration * 0.28);
    const holdEnd = startTime + Math.max(0.06, clampedDuration - releaseSec * 0.4);
    const stopAt = startTime + clampedDuration + releaseSec + 0.04;

    voiceGain.connect(outputNode);
    filter.connect(voiceGain);
    registerVoice(voiceGain, stopAt);

    if (currentPreset === 'rhodes') {
      // Warm electric piano: pure fundamental + soft triangle + detuned chorus + bell tine attack
      const oscFund = ctx.createOscillator();
      const oscBody = ctx.createOscillator();
      const oscChorus = ctx.createOscillator();
      const oscTine = ctx.createOscillator();

      oscFund.type = 'sine';
      oscFund.frequency.setValueAtTime(freq, startTime);

      oscBody.type = 'triangle';
      oscBody.frequency.setValueAtTime(freq, startTime);
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.38, startTime);

      oscChorus.type = 'sine';
      oscChorus.frequency.setValueAtTime(freq, startTime);
      oscChorus.detune.setValueAtTime(3.8, startTime);
      const chorusGain = ctx.createGain();
      chorusGain.gain.setValueAtTime(0.24, startTime);

      // Metallic Rhodes tine bell transient
      oscTine.type = 'sine';
      oscTine.frequency.setValueAtTime(freq * 4, startTime);
      const tineGain = ctx.createGain();
      const tinePeak = Math.min(0.24, 0.14 * Math.max(0.7, gainScale));
      tineGain.gain.setValueAtTime(tinePeak, startTime);
      tineGain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.085);

      const brightCutoff = Math.min(4800, freq * (5.2 + Math.min(2, gainScale)));
      const warmCutoff = Math.max(360, freq * 1.9);
      filter.frequency.setValueAtTime(brightCutoff, startTime);
      filter.frequency.exponentialRampToValueAtTime(warmCutoff, startTime + Math.min(0.65, clampedDuration * 0.7));
      filter.Q.setValueAtTime(0.8, startTime);

      voiceGain.gain.setValueAtTime(0.0001, startTime);
      voiceGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.011);
      voiceGain.gain.exponentialRampToValueAtTime(peakGain * 0.56, startTime + Math.min(0.24, clampedDuration * 0.35));
      voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain * 0.28), holdEnd);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + clampedDuration + releaseSec * 0.55);

      oscFund.connect(filter);
      oscBody.connect(bodyGain);
      bodyGain.connect(filter);
      oscChorus.connect(chorusGain);
      chorusGain.connect(filter);
      oscTine.connect(tineGain);
      tineGain.connect(filter);

      oscFund.start(startTime);
      oscBody.start(startTime);
      oscChorus.start(startTime);
      oscTine.start(startTime);
      oscFund.stop(stopAt);
      oscBody.stop(stopAt);
      oscChorus.stop(stopAt);
      oscTine.stop(startTime + 0.11);
    } else if (currentPreset === 'grand') {
      // Acoustic Grand Piano: harmonic string unison + felt hammer thump
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const oscH2 = ctx.createOscillator();
      const oscH3 = ctx.createOscillator();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc1.detune.setValueAtTime(-1.8, startTime);

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq, startTime);
      osc2.detune.setValueAtTime(1.8, startTime);
      const unisonGain = ctx.createGain();
      unisonGain.gain.setValueAtTime(0.72, startTime);

      oscH2.type = 'sine';
      oscH2.frequency.setValueAtTime(freq * 2, startTime);
      const h2Gain = ctx.createGain();
      h2Gain.gain.setValueAtTime(0.26 * (1 - registerNorm * 0.35), startTime);
      h2Gain.gain.exponentialRampToValueAtTime(0.03, startTime + clampedDuration * 0.75);

      oscH3.type = 'sine';
      oscH3.frequency.setValueAtTime(freq * 3, startTime);
      const h3Gain = ctx.createGain();
      h3Gain.gain.setValueAtTime(0.11 * (1 - registerNorm * 0.4), startTime);
      h3Gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.28);

      const startCut = Math.min(6500, freq * (7.5 + gainScale));
      const endCut = Math.max(420, freq * 2.1);
      filter.frequency.setValueAtTime(startCut, startTime);
      filter.frequency.exponentialRampToValueAtTime(endCut, startTime + Math.min(0.5, clampedDuration * 0.65));
      filter.Q.setValueAtTime(0.65, startTime);

      voiceGain.gain.setValueAtTime(0.0001, startTime);
      voiceGain.gain.linearRampToValueAtTime(peakGain * 1.05, startTime + 0.007);
      voiceGain.gain.exponentialRampToValueAtTime(peakGain * 0.48, startTime + Math.min(0.2, clampedDuration * 0.3));
      voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain * 0.22), holdEnd);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + clampedDuration + releaseSec * 0.5);

      // Felt hammer attack transient
      triggerPluckNoiseBurst(
        ctx,
        filter,
        startTime,
        Math.min(3200, freq * 3.5),
        peakGain * 0.18,
        0.024
      );

      osc1.connect(filter);
      osc2.connect(unisonGain);
      unisonGain.connect(filter);
      oscH2.connect(h2Gain);
      h2Gain.connect(filter);
      oscH3.connect(h3Gain);
      h3Gain.connect(filter);

      osc1.start(startTime);
      osc2.start(startTime);
      oscH2.start(startTime);
      oscH3.start(startTime);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
      oscH2.stop(stopAt);
      oscH3.stop(startTime + 0.32);
    } else {
      // Nylon Bossa Guitar: warm plucked string + woody finger pluck transient
      const oscMain = ctx.createOscillator();
      const oscSub = ctx.createOscillator();

      oscMain.type = 'triangle';
      oscMain.frequency.setValueAtTime(freq, startTime);

      oscSub.type = 'sine';
      oscSub.frequency.setValueAtTime(freq, startTime);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.42, startTime);

      filter.frequency.setValueAtTime(Math.min(4200, freq * 8), startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.45), startTime + 0.22);
      filter.Q.setValueAtTime(1.1, startTime);

      voiceGain.gain.setValueAtTime(0.0001, startTime);
      voiceGain.gain.linearRampToValueAtTime(peakGain * 1.08, startTime + 0.008);
      voiceGain.gain.exponentialRampToValueAtTime(peakGain * 0.42, startTime + Math.min(0.19, clampedDuration * 0.28));
      voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain * 0.16), holdEnd);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, startTime + clampedDuration + releaseSec * 0.45);

      triggerPluckNoiseBurst(
        ctx,
        filter,
        startTime,
        Math.min(2400, freq * 4),
        peakGain * 0.22,
        0.022
      );

      oscMain.connect(filter);
      oscSub.connect(subGain);
      subGain.connect(filter);

      oscMain.start(startTime);
      oscSub.start(startTime);
      oscMain.stop(stopAt);
      oscSub.stop(stopAt);
    }
  });
}

export function playMetronomeClick(isDownbeat: boolean, delaySec = 0): void {
  const bus = getMasterBus();
  if (!bus) return;
  const { ctx, dryInput } = bus;

  const now = ctx.currentTime + Math.max(0, delaySec);

  // Studio woodblock / clave sound (dual resonant partials + crisp transient)
  const oscPrimary = ctx.createOscillator();
  const oscOver = ctx.createOscillator();
  const gain = ctx.createGain();
  const overGain = ctx.createGain();

  const f1 = isDownbeat ? 1480 : 980;
  const f2 = isDownbeat ? 2260 : 1520;
  const clickDur = isDownbeat ? 0.052 : 0.04;

  oscPrimary.type = 'sine';
  oscPrimary.frequency.setValueAtTime(f1, now);
  oscPrimary.frequency.exponentialRampToValueAtTime(f1 * 0.94, now + clickDur);

  oscOver.type = 'triangle';
  oscOver.frequency.setValueAtTime(f2, now);
  overGain.gain.setValueAtTime(0.28, now);
  overGain.gain.exponentialRampToValueAtTime(0.001, now + clickDur * 0.65);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(isDownbeat ? 0.22 : 0.14, now + 0.0025);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + clickDur);

  oscPrimary.connect(gain);
  oscOver.connect(overGain);
  overGain.connect(gain);
  gain.connect(dryInput);

  triggerPluckNoiseBurst(
    ctx,
    dryInput,
    now,
    isDownbeat ? 2900 : 2100,
    isDownbeat ? 0.09 : 0.055,
    0.008
  );

  oscPrimary.start(now);
  oscOver.start(now);
  oscPrimary.stop(now + clickDur + 0.015);
  oscOver.stop(now + clickDur + 0.015);
}
