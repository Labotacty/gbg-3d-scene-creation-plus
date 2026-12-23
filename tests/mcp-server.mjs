import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rmdir, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseSceneFile } from "../src/scene-loading.js";
import { createGbgScene, validateGbgScene } from "../src/gbg-scene-core.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { generateDrawingPngDataUrl } from "../mcp/texture-generator.mjs";

await mkdir("data", { recursive: true });
const testDir = await mkdtemp("data/mcp-test-");
const outside = await mkdtemp(path.join(tmpdir(), "gbg-mcp-test-"));
const importedTexturePath = path.join(testDir, "texture.png");
const scenePath = path.join(testDir, "scene.json");
const link = path.join(testDir, "external");
await symlink(outside, link, "junction");

const transport = new StdioClientTransport({
  command: process.execPath,
  args: ["mcp/gbg-scene-server.mjs"],
  cwd: process.cwd(),
  stderr: "pipe",
});
const client = new Client({ name: "gbg-scene-test", version: "1.0.0" });

function parsed(result) {
  assert.equal(result.isError, undefined);
  return JSON.parse(result.content[0].text);
}

try {
  await client.connect(transport);
  const tools = await client.listTools();
  assert.deepEqual(
    tools.tools.map((tool) => tool.name),
    ["create_scene", "get_scene", "add_objects", "update_objects", "create_linear_array", "create_circular_array", "create_texture_pattern", "create_pixel_texture", "import_texture_file", "assign_texture", "device_texture_palette", "validate_scene", "save_scene", "load_scene"],
  );

  parsed(await client.callTool({ name: "create_scene", arguments: { name: "MCP Integration" } }));
  const added = parsed(await client.callTool({
    name: "add_objects",
    arguments: { objects: [{ type: "cube", name: "wall", position: [0, 2, 0], scale: [6, 4, 0.2], color: "#dddddd" }] },
  }));
  const wallId = added.created[0].uuid;
  const texture = parsed(await client.callTool({
    name: "create_texture_pattern",
    arguments: { name: "windows.png", pattern: "window-grid", foreground: "#85ebff", transparentBackground: true, size: 12, gap: 4 },
  }));
  const customTexture = parsed(await client.callTool({
    name: "create_pixel_texture",
    arguments: {
      name: "warning.png",
      background: "#00000000",
      operations: [
        { type: "rect", x: 0, y: 0, width: 64, height: 8, color: "#ffff00" },
        { type: "line", x1: 0, y1: 63, x2: 63, y2: 0, width: 4, color: "#ff0000" },
      ],
    },
  }));
  assert.equal(customTexture.operationCount, 2);

  const importSource = generateDrawingPngDataUrl({
    background: "#112233",
    operations: [{ type: "circle", cx: 32, cy: 32, radius: 12, color: "#ffffff" }],
  });
  await writeFile(importedTexturePath, Buffer.from(importSource.split(",")[1], "base64"));
  const importedTexture = parsed(await client.callTool({
    name: "import_texture_file",
    arguments: { path: importedTexturePath, name: "imported.png" },
  }));
  assert.equal(importedTexture.size, 64);
  parsed(await client.callTool({
    name: "assign_texture",
    arguments: { ids: [wallId], assetId: texture.assetId, faces: ["z+"], sizeX: 1, sizeY: 1 },
  }));
  parsed(await client.callTool({
    name: "assign_texture",
    arguments: { ids: [wallId], assetId: customTexture.assetId, faces: ["z-", "x-center"], sizeX: 1, sizeY: 1 },
  }));
  const validation = parsed(await client.callTool({ name: "validate_scene", arguments: {} }));
  assert.equal(validation.valid, true);

  const saved = parsed(await client.callTool({ name: "save_scene", arguments: { path: scenePath } }));
  assert.equal(saved.saved, scenePath);
  const file = parseSceneFile(await readFile(scenePath, "utf8"));
  assert.equal(file.objects.length, 1);
  assert.equal(file.objects[0].textureBodyVisible, true);
  assert.equal(Object.keys(file.textureAssets).length, 3);
  assert.ok(file.textureAssets[texture.assetId].data.startsWith("data:image/png;base64,"));

  const palette = parsed(await client.callTool({ name: "device_texture_palette", arguments: {} }));
  assert.equal(palette.colors.length, 117);
  assert.deepEqual(validation.minimum, { objects: 1, textures: 2, total: 3 });
  assert.equal(validation.arduino.byteCount, 29);

  const rejected = await client.callTool({ name: "save_scene", arguments: { path: path.join(link, "outside.json") } });
  assert.equal(rejected.isError, true);
  await assert.rejects(readFile(path.join(outside, "outside.json")), { code: "ENOENT" });
  for (const invalidPath of ["index.html", ".mcp.json", "package.json", "examples/unused.json",
    path.join(testDir, "scene.txt")]) {
    const blocked = await client.callTool({ name: "save_scene", arguments: { path: invalidPath } });
    assert.equal(blocked.isError, true, invalidPath);
  }
  const directEscape = await client.callTool({ name: "load_scene", arguments: { path: "../outside.json" } });
  assert.equal(directEscape.isError, true);
  const loaded = parsed(await client.callTool({ name: "load_scene", arguments: { path: scenePath } }));
  assert.equal(loaded.summary.objectCount, 1);

  const overBudget = createGbgScene();
  overBudget.objects = Array.from({ length: 513 }, (_, index) => ({
    ...file.objects[0],
    uuid: "object-" + index,
    name: "Object " + index,
    texturePreviews: index < 129 ? [{ assetId: "image-" + index, faces: ["z+"] }] : [],
  }));
  overBudget.textureAssets = Object.fromEntries(Array.from({ length: 129 }, (_, index) => [
    "image-" + index,
    { data: "distinct-image-" + index },
  ]));
  const budget = validateGbgScene(overBudget);
  assert.equal(budget.valid, false);
  assert.deepEqual(budget.minimum, { objects: 513, textures: 129, total: 642 });
  assert.equal(budget.errors.length, 2);

  const device = parsed(await client.callTool({
    name: "create_pixel_texture",
    arguments: { device: true, operations: [
      { type: "pixel", x: 0, y: 0, color: "#1122337f" },
      { type: "pixel", x: 1, y: 0, color: "#11223380" },
    ] },
  }));
  assert.equal(device.device, true);
  assert.deepEqual(device.changes, { offPalette: 1, partial: 2, erased: 1 });
  const addedDevice = parsed(await client.callTool({ name: "add_objects", arguments: {
    objects: [{ type: "cube", name: "tested wall", position: [0, 0, 0], scale: [4, 2, 0.2], color: "#dddddd" }],
  } }));
  const deviceArgs = { ids: [addedDevice.created[0].uuid], assetId: device.assetId, faces: ["z-", "x-center"],
    sizeX: 0.8, sizeY: 1.6, rotation: 30 };
  parsed(await client.callTool({ name: "assign_texture", arguments: { ...deviceArgs, flipX: true, faces: ["y+"] } }));
  parsed(await client.callTool({ name: "assign_texture", arguments: deviceArgs }));
  parsed(await client.callTool({ name: "assign_texture", arguments: { ...deviceArgs, textureBodyVisible: false } }));
  const copies = parsed(await client.callTool({
    name: "create_linear_array", arguments: { ids: deviceArgs.ids, copies: 1, offset: [2, 0, 0] },
  }));
  assert.equal(copies.created[0].textureBodyVisible, false);
  parsed(await client.callTool({
    name: "assign_texture", arguments: { ...deviceArgs, ids: [copies.created[0].uuid], textureBodyVisible: true },
  }));
  const deviceCheck = parsed(await client.callTool({ name: "validate_scene", arguments: {} }));
  assert.equal(deviceCheck.valid, true);
  assert.deepEqual(deviceCheck.minimum, { objects: 3, textures: 3, total: 6 });
  const savedDevice = parsed(await client.callTool({ name: "save_scene", arguments: { path: scenePath } }));
  const deviceScene = parseSceneFile(await readFile(savedDevice.saved, "utf8"));
  assert.equal(deviceScene.textureAssets[device.assetId].device, true);
  assert.equal(deviceScene.objects[1].textureBodyVisible, false);
  assert.equal(deviceScene.objects[2].textureBodyVisible, true);
  assert.deepEqual(deviceScene.objects[1].texturePreviews[1], {
    assetId: device.assetId, faces: ["z-", "x-center"], sizeX: 0.8, sizeY: 1.6, rotation: 30, flipX: false, flipY: false,
  });
} finally {
  await client.close();
  await unlink(importedTexturePath).catch(() => {});
  await unlink(scenePath).catch(() => {});
  if (process.platform === "win32") await rmdir(link);
  else await unlink(link);
  await rmdir(testDir);
  await rmdir(outside);
}

console.log("PASS: MCP stdio tools create, texture, validate, and save a compatible GBG scene");
