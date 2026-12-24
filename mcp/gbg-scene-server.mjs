import { mkdir, mkdtemp, readFile, realpath, rename, rmdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  addGbgObjects,
  assignTextureToObjects,
  createCircularArray,
  createGbgScene,
  createLinearArray,
  registerTextureAsset,
  summarizeGbgScene,
  updateGbgObjects,
  validateGbgScene,
} from "../src/gbg-scene-core.js";
import {
  decodeDeviceTextureData,
  generateDrawingPngDataUrl,
  generatePatternPngDataUrl,
  makeDeviceTextureData,
  MCP_TEXTURE_PATTERNS,
  normalizePngToDataUrl,
} from "./texture-generator.mjs";
import { DEVICE_PNG_PREFIX, DEVICE_TEXTURE_PALETTE } from "../src/device-textures.js";
import { parseSceneFile } from "../src/scene-loading.js";

const projectRoot = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const sceneDataRoot = path.join(projectRoot, "data");
let scene = createGbgScene();

const deviceOption = z.boolean().default(false).describe("Convert to the Switch 64×64 palette and binary transparency");

function registerCreatedTexture(name, data, device) {
  const converted = device ? makeDeviceTextureData(data) : { data };
  const assetId = registerTextureAsset(scene, { name, data: converted.data, device });
  return { assetId, name: scene.textureAssets[assetId].name, size: 64,
    ...(device ? { device, changes: converted.changes } : {}) };
}

const vector3 = z.tuple([z.number(), z.number(), z.number()]);
const selectionShape = {
  ids: z.array(z.string()).optional().describe("Object UUIDs"),
  names: z.array(z.string()).optional().describe("Exact object names"),
};
const face = z.enum(["x-", "x+", "y-", "y+", "z-", "z+", "x-center", "y-center", "z-center"]);
const textureColor = z.string().regex(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i);
const pixelCoordinate = z.number().min(-128).max(191);
const drawingOperation = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("pixel"),
    x: pixelCoordinate,
    y: pixelCoordinate,
    color: textureColor,
  }),
  z.object({
    type: z.literal("rect"),
    x: pixelCoordinate,
    y: pixelCoordinate,
    width: z.number().min(1).max(256),
    height: z.number().min(1).max(256),
    color: textureColor,
  }),
  z.object({
    type: z.literal("line"),
    x1: pixelCoordinate,
    y1: pixelCoordinate,
    x2: pixelCoordinate,
    y2: pixelCoordinate,
    width: z.number().min(1).max(32).default(1),
    color: textureColor,
  }),
  z.object({
    type: z.literal("circle"),
    cx: pixelCoordinate,
    cy: pixelCoordinate,
    radius: z.number().min(1).max(128),
    filled: z.boolean().default(true),
    width: z.number().min(1).max(32).default(1),
    color: textureColor,
  }),
  z.object({
    type: z.literal("polygon"),
    points: z.array(z.tuple([pixelCoordinate, pixelCoordinate])).min(3).max(128),
    filled: z.boolean().default(true),
    outline: z.boolean().default(false),
    width: z.number().min(1).max(32).default(1),
    color: textureColor,
  }),
]);

function result(value) {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function withinProject(resolved) {
  const relative = path.relative(projectRoot, resolved);
  if (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
    throw new Error("The path must stay inside the GBG project.");
  }
  return resolved;
}

function projectPath(requestedPath) {
  const resolved = withinProject(path.resolve(projectRoot, requestedPath));
  if (resolved === projectRoot) throw new Error("Specify a file inside the GBG project.");
  return resolved;
}

function withinSceneData(resolved) {
  const relative = path.relative(sceneDataRoot, resolved);
  if (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative)) {
    throw new Error("Scene saves must stay inside data/.");
  }
  return resolved;
}

async function sceneDirectory(directory) {
  if (directory === sceneDataRoot) {
    await mkdir(directory, { recursive: true });
    return withinSceneData(await realpath(directory));
  }
  try {
    return withinSceneData(await realpath(directory));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const parent = await sceneDirectory(path.dirname(directory));
    const target = path.join(parent, path.basename(directory));
    await mkdir(target, { recursive: true });
    return withinSceneData(await realpath(target));
  }
}

async function writeProjectScene(requestedPath, content) {
  const requested = withinSceneData(projectPath(requestedPath));
  if (path.extname(requested).toLowerCase() !== ".json" || path.basename(requested).includes(":")) {
    throw new Error("Use a .json scene filename inside data/.");
  }
  const directory = await sceneDirectory(path.dirname(requested));
  const output = path.join(directory, path.basename(requested));
  try {
    withinSceneData(await realpath(output));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const temporaryDirectory = await mkdtemp(path.join(directory, ".gbg-save-"));
  const temporary = path.join(temporaryDirectory, "scene.json");
  try {
    await writeFile(temporary, content, "utf8");
    await rename(temporary, output);
  } finally {
    await unlink(temporary).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
    await rmdir(temporaryDirectory);
  }
  return output;
}

const server = new McpServer(
  { name: "gbg-scene", version: "0.2.0" },
  {
    instructions:
      "Build Game Builder Garage scenes using meters. Position is limited to -100..100 on each axis and Switch object dimensions are 0.1..10. " +
      "Rotations supplied to tools are degrees. Textures support cubes, cylinders, and spheres and do not affect Arduino output. " +
      "Use create_pixel_texture for custom 64x64 drawings and import_texture_file for project PNG files. " +
      "Call validate_scene before save_scene. Prefer batch add_objects calls over one call per object.",
  },
);

server.registerTool(
  "create_scene",
  {
    title: "Create GBG scene",
    description: "Reset the in-memory scene and start a new empty GBG scene.",
    inputSchema: { name: z.string().default("MCP Scene") },
    annotations: { destructiveHint: true, idempotentHint: true },
  },
  async ({ name }) => {
    scene = createGbgScene({ name });
    return result(summarizeGbgScene(scene));
  },
);

server.registerTool(
  "get_scene",
  {
    title: "Get GBG scene",
    description: "Return a compact summary of the current in-memory scene and all object IDs.",
    inputSchema: {},
    annotations: { readOnlyHint: true },
  },
  async () => result(summarizeGbgScene(scene)),
);

server.registerTool(
  "add_objects",
  {
    title: "Add GBG objects",
    description: "Add cubes, cylinders, or spheres in a batch. Rotation values are degrees. AG3D maps body colors to its fixed palette; see AGENTS.md for the hex values.",
    inputSchema: {
      objects: z.array(z.object({
        type: z.enum(["cube", "cylinder", "sphere"]),
        name: z.string().optional(),
        color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
        position: vector3.optional(),
        rotationDegrees: vector3.optional(),
        scale: vector3.optional(),
      })).min(1),
    },
    annotations: { destructiveHint: false },
  },
  async ({ objects }) => result({ created: addGbgObjects(scene, objects), summary: summarizeGbgScene(scene) }),
);

server.registerTool(
  "update_objects",
  {
    title: "Update GBG objects",
    description: "Update objects selected by UUID or exact name. Position and scale are absolute; delta fields are relative.",
    inputSchema: {
      ...selectionShape,
      position: vector3.optional(),
      positionDelta: vector3.optional(),
      rotationDegrees: vector3.optional(),
      rotationDeltaDegrees: vector3.optional(),
      scale: vector3.optional(),
      scaleMultiplier: z.union([z.number(), vector3]).optional(),
      color: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
    },
    annotations: { destructiveHint: false },
  },
  async ({ ids, names, ...changes }) => result({ updated: updateGbgObjects(scene, { ids, names }, changes), summary: summarizeGbgScene(scene) }),
);

server.registerTool(
  "create_linear_array",
  {
    title: "Create linear array",
    description: "Create a number of new copies at repeated XYZ offsets. The originals are retained.",
    inputSchema: {
      ...selectionShape,
      copies: z.number().int().min(1).max(200),
      offset: vector3,
    },
    annotations: { destructiveHint: false },
  },
  async (args) => result({ created: createLinearArray(scene, args), summary: summarizeGbgScene(scene) }),
);

server.registerTool(
  "create_circular_array",
  {
    title: "Create circular array",
    description: "Create new copies evenly around the Y axis. Orientation may stay fixed, face inward, face outward, or follow the tangent.",
    inputSchema: {
      ...selectionShape,
      copies: z.number().int().min(1).max(200),
      center: vector3.optional(),
      orientation: z.enum(["keep", "center", "out", "tangent"]).default("keep"),
    },
    annotations: { destructiveHint: false },
  },
  async (args) => result({ created: createCircularArray(scene, args), summary: summarizeGbgScene(scene) }),
);

server.registerTool(
  "create_texture_pattern",
  {
    title: "Create texture pattern",
    description: `Generate an internal 64x64 PNG texture. Patterns: ${MCP_TEXTURE_PATTERNS.join(", ")}.`,
    inputSchema: {
      name: z.string().optional(),
      pattern: z.enum(MCP_TEXTURE_PATTERNS),
      device: deviceOption,
      foreground: z.string().regex(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i).default("#ffffff"),
      background: z.string().regex(/^#[0-9a-f]{6}([0-9a-f]{2})?$/i).default("#000000"),
      transparentBackground: z.boolean().default(true),
      size: z.number().int().min(1).max(64).default(8),
      gap: z.number().int().min(0).max(64).default(8),
    },
    annotations: { destructiveHint: false },
  },
  async (args) => {
    const data = generatePatternPngDataUrl(args);
    return result({ ...registerCreatedTexture(args.name || `${args.pattern}.png`, data, args.device), pattern: args.pattern });
  },
);

server.registerTool(
  "create_pixel_texture",
  {
    title: "Create custom pixel texture",
    description: "Draw a custom internal 64x64 PNG by layering pixels, rectangles, lines, circles, and polygons. Coordinates use a top-left origin from 0 to 63; shapes may extend beyond the canvas and are clipped.",
    inputSchema: {
      name: z.string().default("custom-texture.png"),
      background: textureColor.default("#00000000"),
      operations: z.array(drawingOperation).min(1).max(1000),
      device: deviceOption,
    },
    annotations: { destructiveHint: false },
  },
  async (args) => {
    const data = generateDrawingPngDataUrl(args);
    return result({ ...registerCreatedTexture(args.name, data, args.device), operationCount: args.operations.length });
  },
);

server.registerTool(
  "import_texture_file",
  {
    title: "Import project PNG texture",
    description: "Import a PNG file from inside this project, resize it to 64x64 with nearest-neighbor sampling, and register it as an internal texture.",
    inputSchema: {
      path: z.string(),
      name: z.string().optional(),
      device: deviceOption,
    },
    annotations: { destructiveHint: false },
  },
  async ({ path: requestedPath, name, device }) => {
    const inputPath = withinProject(await realpath(projectPath(requestedPath)));
    const source = await readFile(inputPath);
    if (source.length > 10 * 1024 * 1024) throw new Error("Texture PNG must be 10 MB or smaller.");
    let data;
    if (device) {
      const original = DEVICE_PNG_PREFIX + source.toString("base64");
      try {
        if (decodeDeviceTextureData(original).pixels) data = original;
      } catch {
        // The legacy importer can still resize and re-encode larger inputs.
      }
    }
    data ??= normalizePngToDataUrl(source);
    return result({ ...registerCreatedTexture(name || path.basename(inputPath), data, device), source: path.relative(projectRoot, inputPath) });
  },
);

server.registerTool(
  "assign_texture",
  {
    title: "Assign texture to objects",
    description: "Assign an existing internal texture to one or more faces on selected cubes, cylinders, or spheres. Later assignments replace only conflicting faces. Set textureBodyVisible to show or hide the body; new textured objects default to visible.",
    inputSchema: {
      ...selectionShape,
      assetId: z.string(),
      textureBodyVisible: z.boolean().optional(),
      faces: z.array(face).min(1),
      sizeX: z.number().min(0.1).max(10).default(1),
      sizeY: z.number().min(0.1).max(10).default(1),
      rotation: z.number().min(-180).max(180).default(0),
      flipX: z.boolean().default(false),
      flipY: z.boolean().default(false),
    },
    annotations: { destructiveHint: false },
  },
  async ({ ids, names, ...settings }) => result({ updated: assignTextureToObjects(scene, { ids, names }, settings).map((object) => object.uuid) }),
);

server.registerTool(
  "device_texture_palette",
  {
    title: "Get the Switch texture palette",
    description: "List the 117 opaque colors and transparent color for actual Switch textures.",
    inputSchema: {},
    annotations: { readOnlyHint: true },
  },
  async () => result({ colors: DEVICE_TEXTURE_PALETTE, transparent: { id: 47, color: "#00000000" } }),
);

server.registerTool(
  "validate_scene",
  {
    title: "Validate GBG scene",
    description: "Check object dimensions, texture references, the minimum Nodon counts, and Arduino export diagnostics.",
    inputSchema: {},
    annotations: { readOnlyHint: true },
  },
  async () => result(validateGbgScene(scene)),
);

server.registerTool(
  "save_scene",
  {
    title: "Save GBG scene",
    description: "Validate and save the current scene to a .json file inside data/. Default: data/mcp-scene.json.",
    inputSchema: { path: z.string().default("data/mcp-scene.json") },
    annotations: { destructiveHint: false, idempotentHint: true },
  },
  async ({ path: requestedPath }) => {
    const validation = validateGbgScene(scene);
    if (!validation.valid) return { content: [{ type: "text", text: JSON.stringify(validation, null, 2) }], isError: true };
    const outputPath = await writeProjectScene(requestedPath, `${JSON.stringify(scene, null, 2)}\n`);
    return result({ saved: path.relative(projectRoot, outputPath), validation, summary: summarizeGbgScene(scene) });
  },
);

server.registerTool(
  "load_scene",
  {
    title: "Load GBG scene",
    description: "Load a scene JSON file from inside this project into MCP memory.",
    inputSchema: { path: z.string().default("data/mcp-scene.json") },
    annotations: { destructiveHint: true },
  },
  async ({ path: requestedPath }) => {
    const inputPath = withinProject(await realpath(projectPath(requestedPath)));
    const loaded = parseSceneFile(await readFile(inputPath, "utf8"));
    loaded.textureAssets ??= {};
    const validation = validateGbgScene(loaded);
    scene = loaded;
    return result({ loaded: path.relative(projectRoot, inputPath), validation, summary: summarizeGbgScene(scene) });
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);

process.on("SIGINT", async () => {
  await server.close();
  process.exit(0);
});
