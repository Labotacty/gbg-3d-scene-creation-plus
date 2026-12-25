import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as THREE from "three";
import { createArduinodonExport } from "../src/arduinodon-export.js";
import { generateArduinoStringFromScene } from "../src/arduino-format.js";

function sceneGraph(scene) {
  const world = new THREE.Group();
  world.scale.z = -1;
  const nodes = new Map(scene.objects.map(record => {
    const object = new THREE.Object3D();
    object.name = record.name;
    object.userData = { type: record.type, color: record.color };
    object.position.fromArray(record.pos);
    object.rotation.set(...record.rot, scene.globals.euler);
    object.scale.fromArray(record.scl);
    return [record.uuid, object];
  }));
  for (const { uuid, parent } of scene.objects) (nodes.get(parent) ?? world).add(nodes.get(uuid));
  const objects = [...nodes.values()].filter(object => object.userData.type !== "group");
  return { THREE, world, objects };
}

function args(line, name) {
  assert.ok(line.startsWith(name + "(") && line.endsWith(");"), line);
  return line.slice(name.length + 1, -2).split(",").map(Number);
}

for (const file of ["little-observatory", "trail-markers"]) {
  test(`${file} emits one create and one edit per object`, () => {
    const scene = JSON.parse(readFileSync(new URL(`../examples/${file}.json`, import.meta.url), "utf8"));
    const exportResult = createArduinodonExport(sceneGraph(scene));
    const lines = exportResult.commands.split("\n");
    const baseline = generateArduinoStringFromScene(scene).split(",").map(Number);
    assert.deepEqual(exportResult.issues, []);
    assert.equal(lines.length, scene.objects.length * 2);
    scene.objects.forEach((object, index) => {
      const shape = baseline[index * 29];
      const color = baseline[index * 29 + 1];
      assert.deepEqual(args(lines[index * 2], "createObjectNodon"),
        [index, 0, shape, 1, 1, 0, 0, 0, 0, 0, 0, 0, color]);
      assert.deepEqual(args(lines[index * 2 + 1], "editObject"),
        [index, 0, ...object.scl, ...object.rot.map(THREE.MathUtils.radToDeg), ...object.pos]);
    });
  });
}

test("groups flatten to world transforms, excluding the editor's Z mirror", () => {
  const scene = { globals: { euler: "ZYX" }, objects: [
    { uuid: "parent", type: "group", pos: [3, 4, 5], rot: [0, 0, Math.PI / 2], scl: [2, 2, 2] },
    { uuid: "child", parent: "parent", type: "cube", color: "#ff8800",
      pos: [1, 0.125, -0.5], rot: [0, 0, THREE.MathUtils.degToRad(-12.34)], scl: [0.25, 0.6375, 0.5] },
  ] };
  const result = createArduinodonExport(sceneGraph(scene));
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.commands.split("\n"), [
    "createObjectNodon(0,0,0,1,1,0,0,0,0,0,0,0,8);",
    "editObject(0,0,0.5,1.275,1,0,0,77.66,2.75,6,4);",
  ]);

  scene.objects[0].scl = [1, 2, 3];
  const sheared = createArduinodonExport(sceneGraph(scene));
  assert.equal(sheared.commands, "");
  assert.equal(sheared.issues[0].key, "arduinodon.transform");
});

test("precise rotations near 90 degrees and the Importer grid boundary", () => {
  const scene = { globals: { euler: "ZYX" }, objects: Array.from({ length: 209 }, (_, i) => ({
    uuid: String(i), name: String(i), type: "cube",
    pos: [0.25, -0.01, 0], rot: [0, THREE.MathUtils.degToRad(89.99), 0], scl: [1, 1, 1],
  })) };
  const result = createArduinodonExport(sceneGraph(scene));
  const lines = result.commands.split("\n");
  assert.equal(lines.length, 418);
  assert.equal(lines[39], "editObject(0,1,1,1,1,0,89.99,0,0.25,-0.01,0);");
  assert.equal(lines.at(-1), "editObject(18,10,1,1,1,0,89.99,0,0.25,-0.01,0);");

  const extra = { ...scene.objects[0], uuid: "extra" };
  scene.objects.push(extra);
  const overflow = createArduinodonExport(sceneGraph(scene));
  assert.equal(overflow.commands, "");
  assert.deepEqual(overflow.issues, [{ key: "arduinodon.gridLimit", count: 210, limit: 209 }]);

  const gameOverflow = createArduinodonExport({ objects: Array(513) });
  assert.equal(gameOverflow.commands, "");
  assert.deepEqual(gameOverflow.issues.map(issue => issue.key), ["arduinodon.gameLimit", "arduinodon.gridLimit"]);
});
