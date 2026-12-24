import { readFile } from "node:fs/promises";
import { generateArduinoStringFromScene } from "../src/arduino-format.js";

const fixture = JSON.parse(
  await readFile(new URL("../fixtures/arduino-export-baseline.json", import.meta.url)),
);
const actual = generateArduinoStringFromScene(fixture);
if (actual !== fixture.expectedArduinoStream) {
  throw new Error(`Arduino compatibility regression\nexpected: ${fixture.expectedArduinoStream}\nactual:   ${actual}`);
}
console.log(`PASS: ${fixture.objects.length} object(s), ${actual.split(",").length} bytes`);

// Editor palette colors must map to their own Arduino color codes.
const editorPalette = [
  ["#0000ff", 1], ["#ff0000", 2], ["#008000", 3], ["#ffff00", 4],
  ["#00ffff", 5], ["#ff69b4", 6], ["#00ff00", 7], ["#ff8800", 8],
  ["#8800ff", 9], ["#8b4513", 10], ["#dddddd", 11], ["#000000", 12],
];
for (const [color, code] of editorPalette) {
  const object = { type: "cube", color, pos: [0, 0, 0], rot: [0, 0, 0], scl: [1, 1, 1] };
  const colorCode = Number(generateArduinoStringFromScene({ objects: [object] }).split(",")[1]);
  if (colorCode !== code) throw new Error(`Palette color ${color}: expected code ${code}, got ${colorCode}`);
}
console.log(`PASS: ${editorPalette.length} editor palette color codes`);
