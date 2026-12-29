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

  function setCrowdVolume(volume) {
    if (crowdGain) crowdGain.gain.value = volume;
  }

  return { start, hiss, thud, setCrowdVolume };
}
