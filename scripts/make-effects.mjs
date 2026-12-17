import { writeFileSync } from "node:fs";

// Render short mono PCM clips, including the flight time before impact.
const rate = 24000;
for (const kind of ["egg", "cabbage", "slap"]) {
  const contact = kind === "slap" ? 0 : 0.38;
  const n = Math.round(rate * (contact + 0.42));
  const wav = Buffer.alloc(44 + n * 2);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(n * 2, 40);
  let seed = 42, low = 0, mid = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, u = t - contact;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const white = seed / 2147483648 - 1;
    low += 0.13 * (white - low);
    mid += 0.55 * (white - mid);
    const env = (delay, decay) => u < delay ? 0 : Math.exp((delay - u) / decay);
    const pop = (hz, drop) => Math.sin(2 * Math.PI * (hz * u + drop * (1 - Math.exp(-40 * u))));
    let sample;
    if (u < 0) {
      sample = (kind === "egg" ? mid - low : 2 * low) * 0.53 * Math.sin(Math.PI * t / contact) ** 2;
    } else if (kind === "slap") {
      sample = (white - low) * (1.6 * env(0,.021) + .75 * env(.012,.044)) + .65 * pop(245,5) * env(0,.042);
    } else if (kind === "egg") {
      sample = white * (env(0,.012) + .6 * env(.023,.011)) + 2.3 * low * env(.01,.085)
        + .7 * pop(158,8) * env(0,.056) + .23 * pop(410,12) * env(.074,.035);
    } else {
      sample = .73 * pop(125,4) * env(0,.075) + 1.6 * low * env(0,.1)
        + (mid - low) * (env(0,.035) + .85 * env(.055,.04) + .5 * env(.115,.055));
    }
    wav.writeInt16LE(Math.round(31000 * Math.tanh(1.65 * sample)), 44 + 2 * i);
  }
  writeFileSync(new URL("../public/audio/" + kind + ".wav", import.meta.url), wav);
}
