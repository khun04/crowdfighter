// Create audio nodes after the first level selection, when playback is permitted.
export function createAudio() {
  let context;
  let noise;
  let crowdGain;

  function start() {
    if (!context) {
      if (!window.AudioContext) return;
      try {
        context = new AudioContext();
      } catch {
        return;
      }
      noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

      const crowd = context.createBufferSource();
      crowd.buffer = noise;
      crowd.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 600;
      crowdGain = context.createGain();
      crowdGain.gain.value = 0;
      crowd.connect(filter).connect(crowdGain).connect(context.destination);
      crowd.start();
    }
    if (context.state === "suspended") context.resume().catch(() => {});
  }

  function envelope(volume, duration) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    gain.connect(context.destination);
    return gain;
  }

  function hiss(frequency, duration, volume) {
    if (!context) return;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    source.buffer = noise;
    filter.frequency.value = frequency;
    source.connect(filter).connect(envelope(volume, duration));
    source.start();
    source.stop(context.currentTime + duration);
  }

  function thud(frequency, duration, volume) {
    if (!context) return;
    const source = context.createOscillator();
    source.frequency.setValueAtTime(frequency, context.currentTime);
    source.frequency.exponentialRampToValueAtTime(frequency / 3, context.currentTime + duration);
    source.connect(envelope(volume, duration));
    source.start();
    source.stop(context.currentTime + duration);
  }

  function powerRelease(family) {
    if (!context) return;
    const impact = family === "impact";
    const now = context.currentTime;
    const duration = impact ? 0.42 : 0.65;
    if (impact) thud(122, 0.32, 0.48);

    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = impact ? 1.4 : 0.8;
    filter.frequency.setValueAtTime(impact ? 1050 : 520, now);
    filter.frequency.exponentialRampToValueAtTime(impact ? 280 : 3200, now + 0.085);
    filter.frequency.exponentialRampToValueAtTime(impact ? 90 : 850, now + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(impact ? 0.48 : 0.36, now + (impact ? 0.008 : 0.065));
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(now);
    source.stop(now + duration);
  }

  function setCrowdVolume(volume) {
    if (crowdGain) crowdGain.gain.value = volume;
  }

  return { start, hiss, thud, powerRelease, setCrowdVolume };
}
