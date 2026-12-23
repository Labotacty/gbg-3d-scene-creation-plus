import assert from "node:assert/strict";
import {
  mergeTextureAssets,
  remapImportedTextureBindings,
} from "../src/texture-assets.js";

const target = new Map();
let idMap = mergeTextureAssets(target, {
  stripes: { name: "Stripes", data: "data:image/png;base64,AAA" },
});
assert.equal(idMap.get("stripes"), "stripes");
assert.equal(target.get("stripes").name, "Stripes");

idMap = mergeTextureAssets(target, {
  stripes: { name: "Same image", data: "data:image/png;base64,AAA" },
});
assert.equal(idMap.get("stripes"), "stripes");
assert.equal(target.size, 1);

idMap = mergeTextureAssets(
  target,
  { stripes: { name: "Different image", data: "data:image/png;base64,BBB" } },
  (sourceId, attempt) => `${sourceId}-${attempt}`,
);
assert.equal(idMap.get("stripes"), "stripes-1");
assert.equal(target.get("stripes-1").data, "data:image/png;base64,BBB");

const bindings = remapImportedTextureBindings(
  {
    texturePreviews: [
      { assetId: "stripes", faces: ["x-", "x+"], sizeX: 1, sizeY: 2 },
    ],
  },
  idMap,
);
assert.deepEqual(bindings[0].faces, ["x-", "x+"]);
assert.equal(bindings[0].assetId, "stripes-1");

const legacyBindings = remapImportedTextureBindings(
  { texturePreview: { assetId: "stripes", face: "z+" } },
  idMap,
);
assert.deepEqual(legacyBindings[0].faces, ["z+"]);
assert.equal(legacyBindings[0].assetId, "stripes-1");

console.log("PASS: imported texture assets and face bindings are preserved and remapped");
