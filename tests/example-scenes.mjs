import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { validateGbgScene } from "../src/gbg-scene-core.js";

const examples = new URL("../examples/", import.meta.url);
const scenes = readdirSync(examples, { recursive: true }).filter((file) => file.endsWith(".json")).sort();
assert.ok(scenes.length > 0, "expected bundled example scenes");

for (const file of scenes) {
  test(`${file} follows GBG object dimension rules`, () => {
    const scene = JSON.parse(readFileSync(new URL(file, examples), "utf8"));
    const report = validateGbgScene(scene);
    assert.equal(report.valid, true, report.errors.join("\n"));

    for (const { name, type, scl: [x, y, z] } of scene.objects) {
      if (type === "cylinder" || type === "sphere") {
        assert.equal(x, z, `${name}: X and Z must match`);
      }
      if (type === "sphere") {
        assert.equal(x, y, `${name}: X and Y must match`);
      }
    }
  });
}

test("MCP validation warns about mismatched axes without changing legacy sizes", () => {
  const scene = JSON.parse(readFileSync(new URL("little-observatory.json", examples), "utf8"));
  const dome = scene.objects.find(({ uuid }) => uuid === "dome");
  const tower = scene.objects.find(({ uuid }) => uuid === "tower");
  dome.scl = [2.7, 1.6, 2.7];
  tower.scl = [2.5, 2.5, 3];
  const report = validateGbgScene(scene);

  assert.equal(report.valid, true, report.errors.join("\n"));
  assert.deepEqual(report.warnings, [
    "Tower: Cylinder dimensions must match on the X and Z axes.",
    "Dome: Sphere dimensions must match on all three axes (X, Y, Z).",
  ]);
  assert.deepEqual(dome.scl, [2.7, 1.6, 2.7]);
  assert.deepEqual(tower.scl, [2.5, 2.5, 3]);
});
