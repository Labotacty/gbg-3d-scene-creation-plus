// Switch texture palette and color IDs.
export const DEVICE_TEXTURE_PALETTE = [
  { id: 0, color: "#ffffff" },
  { id: 1, color: "#ededed" },
  { id: 2, color: "#d9d9d9" },
  { id: 3, color: "#f3e6ff" },
  { id: 4, color: "#dcb3ff" },
  { id: 5, color: "#c685ff" },
  { id: 6, color: "#e6fbff" },
  { id: 7, color: "#ccf7ff" },
  { id: 8, color: "#85ebff" },
  { id: 9, color: "#f7ffe6" },
  { id: 10, color: "#e6ffb3" },
  { id: 11, color: "#d6ff85" },
  { id: 12, color: "#ffe6e6" },
  { id: 13, color: "#ffb3b3" },
  { id: 14, color: "#ff8585" },
  { id: 15, color: "#b5b5b5" },
  { id: 16, color: "#909090" },
  { id: 17, color: "#6c6c6c" },
  { id: 18, color: "#8800ff" },
  { id: 19, color: "#520099" },
  { id: 20, color: "#29004d" },
  { id: 21, color: "#00d5ff" },
  { id: 22, color: "#00aacc" },
  { id: 23, color: "#006b80" },
  { id: 24, color: "#aaff00" },
  { id: 25, color: "#90d900" },
  { id: 26, color: "#558000" },
  { id: 27, color: "#ff0000" },
  { id: 28, color: "#cc0012" },
  { id: 29, color: "#800000" },
  { id: 30, color: "#484848" },
  { id: 31, color: "#303030" },
  { id: 32, color: "#000000" },
  { id: 33, color: "#bb98d9" },
  { id: 34, color: "#846d99" },
  { id: 35, color: "#5b5266" },
  { id: 36, color: "#98ced9" },
  { id: 37, color: "#5a7a80" },
  { id: 38, color: "#36484d" },
  { id: 39, color: "#c4d998" },
  { id: 40, color: "#89996c" },
  { id: 41, color: "#3d4d1f" },
  { id: 42, color: "#d95757" },
  { id: 43, color: "#804040" },
  { id: 44, color: "#4d1f1f" },
  { id: 48, color: "#fee6ff" },
  { id: 49, color: "#fbb3ff" },
  { id: 50, color: "#f985ff" },
  { id: 51, color: "#e6f2ff" },
  { id: 52, color: "#b3d6ff" },
  { id: 53, color: "#85beff" },
  { id: 54, color: "#ccffd3" },
  { id: 55, color: "#99ffaa" },
  { id: 56, color: "#66ff7e" },
  { id: 57, color: "#fff0e6" },
  { id: 58, color: "#ffd3b3" },
  { id: 59, color: "#ffb885" },
  { id: 63, color: "#f200ff" },
  { id: 64, color: "#c200cc" },
  { id: 65, color: "#7a0080" },
  { id: 66, color: "#1080ff" },
  { id: 67, color: "#005fcc" },
  { id: 68, color: "#003c80" },
  { id: 69, color: "#00d924" },
  { id: 70, color: "#009919" },
  { id: 71, color: "#00590e" },
  { id: 72, color: "#ff6a00" },
  { id: 73, color: "#cc5500" },
  { id: 74, color: "#803500" },
  { id: 78, color: "#d698d9" },
  { id: 79, color: "#7d4080" },
  { id: 80, color: "#4b1f4d" },
  { id: 81, color: "#98b6d9" },
  { id: 82, color: "#405e80" },
  { id: 83, color: "#1f344d" },
  { id: 84, color: "#86bf90" },
  { id: 85, color: "#598060" },
  { id: 86, color: "#1f3323" },
  { id: 87, color: "#d9b398" },
  { id: 88, color: "#805b40" },
  { id: 89, color: "#4d321f" },
  { id: 93, color: "#ffe6f5" },
  { id: 94, color: "#ffb3df" },
  { id: 95, color: "#ff85cc" },
  { id: 96, color: "#e8e6ff" },
  { id: 97, color: "#d0ccff" },
  { id: 98, color: "#a199ff" },
  { id: 99, color: "#e6fffa" },
  { id: 100, color: "#b3fff0" },
  { id: 101, color: "#85ffe7" },
  { id: 102, color: "#fffde6" },
  { id: 103, color: "#fffab3" },
  { id: 104, color: "#fff785" },
  { id: 108, color: "#ff0095" },
  { id: 109, color: "#cc0077" },
  { id: 110, color: "#80004b" },
  { id: 111, color: "#1500ff" },
  { id: 112, color: "#0f00b3" },
  { id: 113, color: "#07004d" },
  { id: 114, color: "#00ffcf" },
  { id: 115, color: "#00cca3" },
  { id: 116, color: "#008066" },
  { id: 117, color: "#ffee00" },
  { id: 118, color: "#ccbe00" },
  { id: 119, color: "#807700" },
  { id: 123, color: "#d998be" },
  { id: 124, color: "#80536d" },
  { id: 125, color: "#4d1f3a" },
  { id: 126, color: "#b2aed9" },
  { id: 127, color: "#656282" },
  { id: 128, color: "#3b3a4d" },
  { id: 129, color: "#98d9cc" },
  { id: 130, color: "#6b9990" },
  { id: 131, color: "#1f4d43" },
  { id: 132, color: "#bfbb86" },
  { id: 133, color: "#807e5a" },
  { id: 134, color: "#4d4b32" },
];

const deviceColors = DEVICE_TEXTURE_PALETTE.map(({ color }) =>
  [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16))
);
const deviceColorKeys = new Set(deviceColors.map((rgb) => rgb.join(",")));

export function convertDevicePixels(source) {
  const pixels = new Uint8ClampedArray(source.length);
  const lost = new Uint8ClampedArray(source.length);
  const offPalette = new Set();
  const cache = new Map();
  let partial = 0;
  let erased = 0;
  for (let i = 0; i < source.length; i += 4) {
    const [r, g, b, alpha] = source.subarray(i, i + 4);
    if (alpha > 0 && alpha < 255) partial += 1;
    if (alpha < 128) {
      if (alpha) {
        lost.set([255, 70, 130, 255], i);
        erased += 1;
      }
      continue;
    }
    const key = [r, g, b].join(",");
    if (!deviceColorKeys.has(key)) offPalette.add(key);
    if (!cache.has(key)) {
      let best;
      let distance = Infinity;
      for (const rgb of deviceColors) {
        const mean = (r + rgb[0]) / 2;
        const score = (2 + mean / 256) * (r - rgb[0]) ** 2
          + 4 * (g - rgb[1]) ** 2 + (2 + (255 - mean) / 256) * (b - rgb[2]) ** 2;
        // Palette order breaks ties by the lowest color ID.
        if (score < distance) {
          distance = score;
          best = rgb;
        }
      }
      cache.set(key, best);
    }
    pixels.set([...cache.get(key), 255], i);
  }
  return { pixels, lost, offPalette: offPalette.size, partial, erased };
}

export const DEVICE_PNG_PREFIX = "data:image/png;base64,";
const DEVICE_TEXTURE_TYPES = ["cube", "cylinder", "sphere"];
const DEVICE_TEXTURE_FACES = ["x-", "x+", "y-", "y+", "z-", "z+", "x-center", "y-center", "z-center"];

export function deviceBindingProblems(type, bindings) {
  if (!DEVICE_TEXTURE_TYPES.includes(type) || !Array.isArray(bindings)) return ["binding"];
  const problems = new Set();
  for (const binding of bindings) {
    if (!binding || !Array.isArray(binding.faces) || !binding.faces.length
      || !binding.faces.every((face) => DEVICE_TEXTURE_FACES.includes(face))) {
      problems.add("face");
      continue;
    }
    if (["flipX", "flipY"].some((key) => key in binding && typeof binding[key] !== "boolean")) problems.add("flip");
    const within = (key, fallback, min, max) => {
      const value = key in binding ? binding[key] : fallback;
      return typeof value === "number" && value >= min && value <= max;
    };
    if (!within("rotation", 0, -180, 180)) problems.add("rotation");
    if (!within("sizeX", 1, 0.1, 10) || !within("sizeY", 1, 0.1, 10)) problems.add("tileSize");
  }
  return [...problems];
}
