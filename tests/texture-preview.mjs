import assert from "node:assert/strict";
import {
  TEXTURE_FACE_CONFIGS,
  applyTextureBinding,
  createTexturePreviewManager,
  createTextureFaceGeometry,
  getTextureBindings,
  getTextureRepeat,
  getTextureTransform,
  orientTextureUV,
} from "../src/texture-preview.js";

assert.deepEqual(Object.keys(TEXTURE_FACE_CONFIGS), [
  "x-", "x+", "y-", "y+", "z-", "z+", "x-center", "y-center", "z-center",
]);

// Asymmetric corner marks for the six outside faces and three center faces.
const lowerLeft = {
  "x-": [1, 0], "x+": [1, 0],
  "y-": [1, 0], "y+": [0, 1],
  "z-": [1, 0], "z+": [1, 0],
  "x-center": [0, 0], "y-center": [0, 1], "z-center": [0, 0],
};
for (const [face, expected] of Object.entries(lowerLeft)) {
  assert.deepEqual(orientTextureUV(face, 0, 0), expected, face);
}

function geometrySamples(points) {
  const positions = points.map(([x, y]) => [x, y, 0]);
  const uv = points.map(([x, y]) => [x + 0.5, y + 0.5]);
  const attribute = (data, setter) => ({
    count: data.length,
    getX: (i) => data[i][0],
    getY: (i) => data[i][1],
    [setter]: (i, ...value) => { data[i] = value; },
  });
  return {
    positions,
    uv,
    getAttribute: (name) => name === "uv" ? attribute(uv, "setXY") : attribute(positions, "setXYZ"),
  };
}
const geometryFactory = {
  PlaneGeometry: class {
    constructor() { return geometrySamples([[-0.5, -0.5], [0, 0], [0.5, 0.5]]); }
  },
  CircleGeometry: class {
    constructor() { return geometrySamples([[-0.5, 0], [0, 0], [0, 0.5]]); }
  },
};
const cylinderSide = createTextureFaceGeometry(geometryFactory, "cylinder", "x+");
assert.deepEqual(cylinderSide.positions[1], [0, 0, 0.501]);
assert.equal(cylinderSide.positions[2][1], 0.5, "cylinder side retains its full height");
assert.ok(Math.abs(cylinderSide.positions[2][0] - cylinderSide.positions[2][2]) < 1e-12);
assert.deepEqual(cylinderSide.uv[0], lowerLeft["x+"]);
const cap = createTextureFaceGeometry(geometryFactory, "cylinder", "y-");
assert.deepEqual(cap.positions, [[-0.5, 0, 0], [0, 0, 0], [0, 0.5, 0]]);
assert.deepEqual(cap.uv[0], [1, 0.5]);
const sphereSide = createTextureFaceGeometry(geometryFactory, "sphere", "y-");
assert.ok(Math.abs(Math.hypot(...sphereSide.positions[0]) - 0.501) < 1e-12);
assert.deepEqual(sphereSide.uv[0], lowerLeft["y-"]);
for (const type of ["cylinder", "sphere"]) {
  const center = createTextureFaceGeometry(geometryFactory, type, "y-center");
  assert.deepEqual(center.positions[0], [-0.5, -0.5, 0], "center plate retains its corners");
  assert.deepEqual(center.uv[0], lowerLeft["y-center"]);
}

const scale = { x: 4, y: 2, z: 3 };
assert.deepEqual(getTextureRepeat("z+", scale, 1, 0.5), { x: 4, y: 4 });
assert.deepEqual(getTextureRepeat("x-center", scale, 1.5, 1), { x: 2, y: 2 });
assert.deepEqual(getTextureRepeat("y-", scale, 2, 1.5), { x: 2, y: 2 });
assert.deepEqual(
  getTextureTransform("z+", scale, { sizeX: 1, sizeY: 0.5, flipX: true, flipY: false }),
  { repeat: { x: -4, y: 4 }, offset: { x: 2.5, y: -1.5 } },
);

const legacy = getTextureBindings({
  texturePreview: { assetId: "old", face: "z+", sizeX: 1, sizeY: 1 },
});
assert.deepEqual(legacy[0].faces, ["z+"], "legacy single-face data remains readable");

const bindings = applyTextureBinding(
  [
    { assetId: "red", faces: ["x+", "z-"], sizeX: 1, sizeY: 1 },
    { assetId: "blue", faces: ["y+"], sizeX: 2, sizeY: 2 },
  ],
  { assetId: "green", faces: ["x+", "x-"], sizeX: 0.5, sizeY: 0.5 },
);
assert.deepEqual(bindings, [
  { assetId: "red", faces: ["z-"], sizeX: 1, sizeY: 1 },
  { assetId: "blue", faces: ["y+"], sizeX: 2, sizeY: 2 },
  { assetId: "green", faces: ["x+", "x-"], sizeX: 0.5, sizeY: 0.5 },
]);

// A loaded base texture has pixels, but each clone starts with its own
// upload version at zero, as in the editor's Three.js version.
const baseTexture = {
  clone: () => ({
    version: 0,
    matrix: { set() {} },
    set needsUpdate(value) {
      if (value) this.version++;
    },
  }),
};
const manager = createTexturePreviewManager({
  THREE: {
    TextureLoader: class {
      load(data, onLoad) { onLoad(baseTexture); }
    },
    MeshBasicMaterial: class {
      constructor({ map }) { this.map = map; }
    },
    PlaneGeometry: class {
      getAttribute() { return { count: 0 }; }
    },
    Mesh: class {
      position = { fromArray() {} };
      rotation = { fromArray() {} };
      constructor(geometry, material) { this.material = material; }
    },
  },
  getAssetData: () => "device-image",
  isDeviceAsset: () => true,
});
const faces = ["x-", "x+", "y-", "y+", "z-", "z+"];
const cube = {
  children: [],
  material: { visible: true },
  scale,
  userData: {
    type: "cube",
    texturePreviews: [{ assetId: "device", faces, sizeX: 1, sizeY: 1 }],
  },
  add(preview) { this.children.push(preview); },
};
assert.equal(await manager.refresh(cube), true);
assert.deepEqual(cube.children.map((preview) => preview.userData.textureFace), faces);
for (const preview of cube.children) {
  assert.equal(preview.material.map.version, 1, `${preview.name} must upload its image on first load`);
}

const texturePreviewSource = await (await import("node:fs/promises")).readFile(
  new URL("../src/texture-preview.js", import.meta.url),
  "utf8",
);
assert.match(texturePreviewSource, /side: THREE\.DoubleSide/);
assert.match(texturePreviewSource, /transparent: false/);
assert.match(texturePreviewSource, /depthWrite: true/);

console.log("PASS: cube multi-face, multi-image bindings and repeat calculation");
