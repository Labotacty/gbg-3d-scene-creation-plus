import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { inflateSync } from "node:zlib";
import * as THREE from "three";
import { createArduinodonExport } from "../src/arduinodon-export.js";
import { parseDevicePng } from "../src/device-png.js";
import { generateArduinoStringFromScene } from "../src/arduino-format.js";

function sceneGraph(scene) {
  const world = new THREE.Group();
  world.scale.z = -1;
  const nodes = new Map(scene.objects.map(record => {
    const object = new THREE.Object3D();
    object.name = record.name;
    object.userData = { ...record };
    object.position.fromArray(record.pos);
    object.rotation.set(...record.rot, scene.globals.euler);
    object.scale.fromArray(record.scl);
    return [record.uuid, object];
  }));
  for (const { uuid, parent } of scene.objects) (nodes.get(parent) ?? world).add(nodes.get(uuid));
  const objects = [...nodes.values()].filter(object => object.userData.type !== "group");
  return {
    THREE, world, objects, getTextureAsset: id => scene.textureAssets?.[id],
    readTexturePixels({ data }) {
      const png = parseDevicePng(Buffer.from(data.split(",")[1], "base64"));
      return png.readPixels(inflateSync(Buffer.concat(png.chunks)));
    },
  };
}

function args(line, name) {
  assert.ok(line.startsWith(name + "(") && line.endsWith(");"), line);
  return line.slice(name.length + 1, -2).split(",").map(Number);
}

for (const file of ["little-observatory", "trail-markers"]) {
  test(`${file} emits one create and one edit per object`, async () => {
    const scene = JSON.parse(readFileSync(new URL(`../examples/${file}.json`, import.meta.url), "utf8"));
    const exportResult = await createArduinodonExport(sceneGraph(scene));
    const lines = exportResult.commands.split("\n");
    const baseline = generateArduinoStringFromScene(scene).split(",").map(Number);
    assert.deepEqual(exportResult.issues, []);
    const textures = file === "trail-markers" ? [
      "createTextureNodon(3,0,0,0,1,4,3);",
      "createTextureNodon(4,0,0,0,2,4,3);",
    ] : [];
    const connections = textures.length ? [
      "createObjectConnection(3,0,1,0);", "createObjectConnection(4,0,2,0);",
    ] : [];
    const textureEdits = textures.length ? [
      "editObject(3,0,0,0,0,0,0,0,-1,1,0);",
      "editObject(4,0,0,0,0,0,0,0,1,1,0);",
    ] : [];
    if (file === "trail-markers") {
      assert.equal(lines[2], "createObjectNodon(2,0,0,0,1,0,0,0,0,0,0,0,11);");
    }
    const objectCount = scene.objects.length;
    const editStart = objectCount + textures.length + connections.length;
    assert.equal(exportResult.textureCount, textures.length);
    assert.equal(lines.length, editStart + objectCount + textureEdits.length);
    assert.deepEqual(lines.slice(objectCount, editStart), [...textures, ...connections]);
    assert.deepEqual(lines.slice(editStart + objectCount), textureEdits);
    scene.objects.forEach((object, index) => {
      const shape = baseline[index * 29];
      const color = baseline[index * 29 + 1];
      const visible = object.textureBodyVisible === false ? 0 : 1;
      assert.deepEqual(args(lines[index], "createObjectNodon"),
        [index, 0, shape, visible, 1, 0, 0, 0, 0, 0, 0, 0, color]);
      assert.deepEqual(args(lines[editStart + index], "editObject"),
        [index, 0, ...object.scl, ...object.rot.map(THREE.MathUtils.radToDeg), ...object.pos]);
    });
  });
}

test("groups flatten to world transforms, excluding the editor's Z mirror", async () => {
  const scene = { globals: { euler: "ZYX" }, objects: [
    { uuid: "parent", type: "group", pos: [3, 4, 5], rot: [0, 0, Math.PI / 2], scl: [2, 2, 2] },
    { uuid: "child", parent: "parent", type: "cube", color: "#ff8800",
      pos: [1, 0.125, -0.5], rot: [0, 0, THREE.MathUtils.degToRad(-12.34)], scl: [0.25, 0.6375, 0.5] },
  ] };
  const result = await createArduinodonExport(sceneGraph(scene));
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.commands.split("\n"), [
    "createObjectNodon(0,0,0,1,1,0,0,0,0,0,0,0,8);",
    "editObject(0,0,0.5,1.275,1,0,0,77.66,2.75,6,4);",
  ]);

  scene.objects[0].scl = [1, 2, 3];
  const sheared = await createArduinodonExport(sceneGraph(scene));
  assert.equal(sheared.commands, "");
  assert.equal(sheared.issues[0].key, "arduinodon.transform");
});

test("precise rotations near 90 degrees and the Importer grid boundary", async () => {
  const scene = { globals: { euler: "ZYX" }, objects: Array.from({ length: 207 }, (_, i) => ({
    uuid: String(i), name: String(i), type: "cube",
    pos: [0.25, -0.01, 0], rot: [0, THREE.MathUtils.degToRad(89.99), 0], scl: [1, 1, 1],
  })) };
  const result = await createArduinodonExport(sceneGraph(scene));
  const lines = result.commands.split("\n");
  assert.equal(lines.length, 414);
  assert.equal(lines[224], "editObject(0,1,1,1,1,0,89.99,0,0.25,-0.01,0);");
  assert.equal(lines.at(-1), "editObject(18,10,1,1,1,0,89.99,0,0.25,-0.01,0);");

  const extra = { ...scene.objects[0], uuid: "extra" };
  scene.objects.push(extra);
  const overflow = await createArduinodonExport(sceneGraph(scene));
  assert.equal(overflow.commands, "");
  assert.deepEqual(overflow.issues, [{ key: "arduinodon.gridLimit", count: 208, limit: 207 }]);

  const gameOverflow = await createArduinodonExport({ objects: Array(513).fill({ userData: {} }) });
  assert.equal(gameOverflow.commands, "");
  assert.deepEqual(gameOverflow.issues.map(issue => issue.key), ["arduinodon.gameLimit", "arduinodon.gridLimit"]);
});

test("identical drawings and faces share one texture per eight objects", async () => {
  const scene = {
    globals: { euler: "ZYX" },
    textureAssets: { a: { data: "image-a" }, b: { data: "image-a" }, blank: { data: "image-blank" } },
    objects: Array.from({ length: 10 }, (_, i) => ({
      uuid: String(i), name: String(i), type: "cube",
      pos: [i, 1, 0], rot: [0, 0, 0], scl: [1, 1, 1],
      texturePreviews: [{ assetId: i === 9 ? "blank" : i % 2 ? "a" : "b",
        faces: i % 2 ? ["y+", "x-center"] : ["x-center", "y+"], rotation: i }],
    })),
  };
  const inputs = sceneGraph(scene);
  const decoded = [];
  inputs.readTexturePixels = ({ data }) => {
    decoded.push(data);
    return data === "image-blank" ? Uint8Array.of(255, 0, 0, 0)
      : Uint8Array.of(255, 0, 0, 0, 255, 0, 0, 0, 255, 106, 0, 255);
  };
  const result = await createArduinodonExport(inputs);
  const lines = result.commands.split("\n");
  assert.deepEqual(result.issues, []);
  assert.equal(result.textureCount, 3);
  assert.deepEqual(decoded, ["image-a", "image-blank"]);
  assert.deepEqual(lines.slice(10, 13), [
    "createTextureNodon(10,0,4,2,0,8,3);",
    "createTextureNodon(11,0,4,2,0,8,3);",
    "createTextureNodon(12,0,4,2,0,13,3);",
  ]);
  assert.deepEqual(lines.slice(13, 23), [
    ...Array.from({ length: 8 }, (_, i) => `createObjectConnection(10,0,${i},0);`),
    "createObjectConnection(11,0,8,0);", "createObjectConnection(12,0,9,0);",
  ]);
  assert.deepEqual(lines.slice(-3), [
    "editObject(10,0,0,0,0,0,0,0,0,1,0);",
    "editObject(11,0,0,0,0,0,0,0,8,1,0);",
    "editObject(12,0,0,0,0,0,0,0,9,1,0);",
  ]);

  const crowded = await createArduinodonExport({
    ...inputs, objects: [...inputs.objects, ...Array(195).fill({ userData: {} })],
  });
  assert.deepEqual(crowded.issues, [{ key: "arduinodon.gridLimit", count: 208, limit: 207 }]);
  assert.equal(crowded.commands, "");
});

test("objects, textures, connections, and edits skip the two reserved top-row cells", async () => {
  const scene = {
    globals: { euler: "ZYX" },
    textureAssets: { image: { data: "drawing" } },
    objects: Array.from({ length: 18 }, (_, i) => ({
      uuid: String(i), name: String(i), type: "cube",
      pos: [i, 1, 0], rot: [0, 0, 0], scl: [1, 1, 1],
      texturePreviews: i === 17 ? [{ assetId: "image", faces: ["z+"] }] : [],
    })),
  };
  const inputs = sceneGraph(scene);
  inputs.readTexturePixels = () => Uint8Array.of(255, 0, 0, 255);
  const result = await createArduinodonExport(inputs);
  assert.deepEqual(result.issues, []);
  const lines = result.commands.split("\n");
  assert.equal(lines.length, 39);
  assert.deepEqual(lines.slice(16, 20), [
    "createObjectNodon(16,0,0,1,1,0,0,0,0,0,0,0,0);",
    "createObjectNodon(0,1,0,1,1,0,0,0,0,0,0,0,0);",
    "createTextureNodon(1,1,0,0,2,4,3);",
    "createObjectConnection(1,1,0,1);",
  ]);
  assert.deepEqual(lines.slice(-2), [
    "editObject(0,1,1,1,1,0,0,0,17,1,0);",
    "editObject(1,1,0,0,0,0,0,0,17,1,0);",
  ]);
  for (const line of lines) {
    const command = line.slice(0, line.indexOf("("));
    const values = args(line, command);
    const cells = command === "createObjectConnection" ? [values.slice(0, 2), values.slice(2, 4)] : [values.slice(0, 2)];
    for (const [x, y] of cells) assert.ok(y !== 0 || x < 17, line);
  }
});
