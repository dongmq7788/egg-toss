export function createEffects() {
  const active = new Set();
  const buffers = new Map();
  let context;
  try {
    context = window.GameAudio.unlock();
  } catch {
    // Browsers without Web Audio can still play the WAV directly.
  }
  const url = kind => "/audio/" + kind + ".wav?v=short2";
  if (context) {
    for (const kind of ["egg", "cabbage", "slap"]) {
      fetch(url(kind))
        .then(response => response.arrayBuffer())
        .then(bytes => context.decodeAudioData(bytes))
        .then(buffer => buffers.set(kind, buffer))
        .catch(() => {}); // Keep direct playback available if decoding fails.
    }
  }

  function play(kind) {
    const buffer = buffers.get(kind);
    if (context && context.state !== "running") context.resume().catch(() => {});
    if (buffer && context.state === "running") {
      // Share the decoded samples, never the playback cursor.
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => {
        active.delete(source);
        source.disconnect();
      };
      active.add(source);
      source.start();
      return;
    }

    const clip = new Audio(url(kind));
    active.add(clip);
    clip.onended = clip.onerror = () => active.delete(clip);
    clip.play().catch(() => active.delete(clip));
  }

  function stop() {
    for (const voice of active) {
      if (voice.stop) voice.stop();
      else voice.pause();
    }
    active.clear();
  }
  return { play, stop };
}
