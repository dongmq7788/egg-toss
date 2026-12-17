import { writeFileSync } from "node:fs";

// Render short mono PCM clips, including the flight time before impact.
const rate = 24000;
for (const kind of ["egg", "cabbage", "slap"]) {
  // The descending arc crosses the face before the 380 ms decal appears.
  const contact = kind === "slap" ? 0 : 0.285;
  const n = Math.round(rate * (kind === "slap" ? .42 : .355));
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
      const flutter = (center, width) => Math.exp(-(((t - center) / width) ** 2));
      sample = kind === "egg"
        ? .13 * (mid - low) * flutter(.115,.059)
        : (white - mid) * (.52 * flutter(.055,.024) + .7 * flutter(.142,.034) + .85 * flutter(.234,.028))
          + .42 * low * flutter(.17,.1);
    } else if (kind === "slap") {
      sample = (white - low) * (1.6 * env(0,.021) + .75 * env(.012,.044)) + .65 * pop(245,5) * env(0,.042);
    } else if (kind === "egg") {
      // Brittle double crack, then a fast downward liquid chirp.
      sample = (white - low) * (1.7 * env(0,.005) + 1.1 * env(.009,.004))
        + .68 * pop(245,19) * env(.007,.019) + 1.1 * mid * env(.014,.014);
    } else {
      // Broad, soft leaf slap without the egg's high click.
      sample = .78 * pop(132,3) * env(0,.021) + 2.4 * low * env(0,.018);
    }
    const fade = kind === "slap" ? 1 : Math.min(1, (n - 1 - i) / (rate * .012));
    wav.writeInt16LE(Math.round(31000 * fade * Math.tanh(1.65 * sample)), 44 + 2 * i);
  }
  writeFileSync(new URL("../public/audio/" + kind + ".wav", import.meta.url), wav);
}
