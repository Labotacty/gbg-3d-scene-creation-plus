import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const html = await readFile("index.html", "utf8");
const fixture = JSON.parse(
  await readFile("fixtures/arduino-export-baseline.json", "utf8"),
);
const match = html.match(/<script type="module">\s*([\s\S]*?)\s*<\/script>/);

if (!match) throw new Error("Embedded module script was not found.");

const moduleSyntaxCheck = spawnSync(
  process.execPath,
  ["--input-type=module", "--check"],
  { input: match[1], encoding: "utf8" },
);
if (moduleSyntaxCheck.status !== 0) {
  throw new Error(`ES module syntax check failed:\n${moduleSyntaxCheck.stderr}`);
}

const moduleBodyWithoutImports = match[1].replace(/^\s*import[\s\S]*?;\s*$/gm, "");
new Function(moduleBodyWithoutImports);

const onloadDefinitions = (moduleBodyWithoutImports.match(/window\.onload\s*=/g) ?? []).length;
if (onloadDefinitions !== 1) {
  throw new Error(`Expected one window.onload definition, found ${onloadDefinitions}.`);
}
if (moduleBodyWithoutImports.includes('new URLSearchParams(location.search).get("scene")')) {
  throw new Error("Scene URL startup loading reached the distribution.");
}

const formatterMatch = moduleBodyWithoutImports.match(
  /(const ARDUINO_BYTES_PER_OBJECT[\s\S]*?)\n\s*let scene = new THREE\.Scene\(\),/,
);
if (!formatterMatch) throw new Error("Inline Arduino formatter was not found.");

const inlineFormatter = new Function(
  `${formatterMatch[1]}\nreturn { generateArduinoStringFromScene };`,
)();
const actual = inlineFormatter.generateArduinoStringFromScene(fixture);
if (actual !== fixture.expectedArduinoStream) {
  throw new Error("Standalone editor Arduino formatter differs from the compatibility fixture.");
}

console.log("PASS: embedded module parses, starts once, and preserves Arduino output");
