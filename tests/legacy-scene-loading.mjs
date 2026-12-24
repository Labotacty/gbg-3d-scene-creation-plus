import assert from "node:assert/strict";
import { parseSceneFile } from "../src/scene-loading.js";

const baseObject = {
  uuid: "test-object", name: "Test object", parent: "root", type: "cube", color: "#dddddd",
  pos: [1, 2, 3], rot: [0, 0.25, 0], scl: [1, 1, 1],
};
const oldGlobals = { euler: "ZYX", sunDir: "40", sunHeight: "42", renderMode: "colors", gridVis: false };
const assets = { image: { name: "synthetic.png", data: "data:image/png;base64,AA==" } };
const singleFace = { assetId: "image", face: "z+", sizeX: 1, sizeY: 1, rotation: 0 };
const multiFace = { assetId: "image", faces: ["z+", "x-"], sizeX: 1, sizeY: 1, rotation: 0 };

// Synthetic objects and images exercise the source scene shapes without redistributing the artworks.
const cases = {
  "partial-globals curved cylinder": {
    globals: { euler: "ZYX", floorVis: true, gridVis: false },
    textureAssets: assets, objects: [{ ...baseObject, type: "cylinder", texturePreviews: [multiFace] }],
  },
  "partial-globals curved sphere": {
    globals: { euler: "ZYX", floorVis: false, gridVis: false },
    textureAssets: assets, objects: [{ ...baseObject, type: "sphere", texturePreviews: [multiFace] }],
  },
  "partial-globals face probe": {
    globals: { euler: "ZYX", floorVis: false, gridVis: true },
    textureAssets: assets, objects: [{ ...baseObject, type: "sphere", texturePreviews: [multiFace], textureBodyVisible: false }],
  },
  "partial-globals untextured objects": { globals: oldGlobals, objects: [baseObject] },
  "v3.0 base format": { globals: { ...oldGlobals, floorColor: "#ffffff", floorVis: false, floorAlpha: "100", uiVis: true, axisVis: false }, objects: [baseObject] },
  "v3.1 single binding": { globals: oldGlobals, textureAssets: assets, objects: [{ ...baseObject, texturePreview: singleFace }] },
  "v3.2 multiple bindings and camera": {
    globals: { ...oldGlobals, shadowVis: true, gridSize: "0.8" }, textureAssets: assets,
    camera: { pos: [0, 5, -6], target: [0, 0, 0], fovH: 90 },
    objects: [{ ...baseObject, texturePreviews: [multiFace], collisionEnabled: true, movableEnabled: true }],
  },
};
for (const [label, source] of Object.entries(cases)) {
  const scene = parseSceneFile(JSON.stringify(source));
  assert.deepEqual(scene.objects, source.objects, label);
  assert.deepEqual(scene.textureAssets, source.textureAssets, label);
  assert.deepEqual(scene.camera, source.camera, label);
  for (const [key, value] of Object.entries(source.globals)) assert.equal(scene.globals[key], value, label);
}
const broken = parseSceneFile(JSON.stringify({
  globals: { sunDir: "", sunHeight: null, floorAlpha: "invalid", gridSize: "", euler: "" },
  objects: [{ ...baseObject, pos: [null, 2, ""], rot: [0, "bad"], scl: [null, 2], texturePreviews: [{ ...multiFace, sizeX: "", rotation: null }] }],
}));
assert.deepEqual([broken.globals.sunDir, broken.globals.sunHeight, broken.globals.floorAlpha, broken.globals.gridSize, broken.globals.euler], ["45", "45", "100", "0.80", "ZYX"]);
assert.deepEqual(broken.objects[0].pos, [0, 2, 0]);
assert.deepEqual(broken.objects[0].rot, [0, 0, 0]);
assert.deepEqual(broken.objects[0].scl, [1, 2, 1]);
assert.deepEqual(broken.objects[0].texturePreviews, [multiFace]);
