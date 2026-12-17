// On iOS a running Web Audio context can still be inaudible until media plays.
const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function createEffects(useMedia = appleMobile) {
  const active = new Set();
  const buffers = new Map();
  const ready = new Map();
  let context;
  function unlock() {
    if (useMedia) {
      try {
        if (navigator.audioSession) navigator.audioSession.type = "playback";
      } catch { /* Older Safari uses the media element's default routing. */ }
    } else {
      try {
        context = window.GameAudio.unlock();
      } catch { /* Fall back to direct media playback. */ }
    }
  }
  unlock();
  const url = kind => "/audio/" + kind + ".wav?v=short2";
  function prepare(kind) {
    const clip = new Audio(url(kind));
    clip.preload = "auto";
    ready.set(kind, clip);
    return clip;
  }
  for (const kind of ["egg", "cabbage", "slap"]) {
    if (context) {
      fetch(url(kind))
        .then(response => response.arrayBuffer())
        .then(bytes => context.decodeAudioData(bytes))
        .then(buffer => buffers.set(kind, buffer))
        .catch(() => {}); // Keep direct playback available if decoding fails.
    } else prepare(kind);
  }

  function play(kind) {
    const buffer = buffers.get(kind);
    if (!context || context.state !== "running") unlock();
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

    // Start inside the tap handler. Prime a fresh element for the next tap.
    const clip = ready.get(kind) || prepare(kind);
    active.add(clip);
    clip.onended = clip.onerror = () => active.delete(clip);
    clip.play().catch(() => active.delete(clip));
    prepare(kind);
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
