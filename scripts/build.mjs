import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const rootFile = "index.html";
const templateFile = "src/index.template.html";
const stylesFile = "src/styles.css";
const localizationFile = "src/localization.js";
const arduinoFormatFile = "src/arduino-format.js";
const selectionToolsFile = "src/selection-tools.js";
const sceneConstraintsFile = "src/scene-constraints.js";
const sceneSerializationFile = "src/scene-serialization.js";
const objectGeometryFile = "src/object-geometry.js";
const historyManagerFile = "src/history-manager.js";
const keyboardShortcutsFile = "src/keyboard-shortcuts.js";
const hierarchyToolsFile = "src/hierarchy-tools.js";
const arrangementToolsFile = "src/arrangement-tools.js";
const texturePreviewFile = "src/texture-preview.js";
const texturePatternsFile = "src/texture-patterns.js";
const textureAssetsFile = "src/texture-assets.js";
const cameraNavigationFile = "src/camera-navigation.js";
const gameCameraFile = "src/game-camera.js";

let template = await readFile(templateFile, "utf8");
const styles = await readFile(stylesFile, "utf8");
function embedModule(source) {
  return source.replace(/^import .* from "\.\/(?:scene-loading|arduino-format|device-textures|texture-preview)\.js";\r?\n/gm, "").replace(/^export /gm, "").trim();
}

const localizationModule = await readFile(localizationFile, "utf8");
const arduinoModule = await readFile(arduinoFormatFile, "utf8");
const selectionToolsModule = await readFile(selectionToolsFile, "utf8");
const sceneConstraintsModule = await readFile(sceneConstraintsFile, "utf8");
const sceneSerializationModule = await readFile(sceneSerializationFile, "utf8");
const objectGeometryModule = await readFile(objectGeometryFile, "utf8");
const historyManagerModule = await readFile(historyManagerFile, "utf8");
const keyboardShortcutsModule = await readFile(keyboardShortcutsFile, "utf8");
const hierarchyToolsModule = await readFile(hierarchyToolsFile, "utf8");
const arrangementToolsModule = await readFile(arrangementToolsFile, "utf8");
const texturePreviewModule = await readFile(texturePreviewFile, "utf8");
const texturePatternsModule = await readFile(texturePatternsFile, "utf8");
const textureAssetsModule = await readFile(textureAssetsFile, "utf8");
const cameraNavigationModule = await readFile(cameraNavigationFile, "utf8");
const gameCameraModule = await readFile(gameCameraFile, "utf8");
const embeddedArduinoFormat = embedModule(arduinoModule);

const { outputFiles: [dependencies] } = await build({
  entryPoints: ["scripts/browser-dependencies.mjs"],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "GBGDependencies",
  minify: true,
  legalComments: "inline",
});
const licenses = await Promise.all(
  ["LICENSE", "THIRD-PARTY-NOTICES"].map((path) => readFile(path, "utf8")),
);
template = template.replace("</head>", () => '<!--\n' + licenses.join("\n") + '\n-->\n  </head>');
const embeddedModules = {
  "/* __BROWSER_DEPENDENCIES__ */": dependencies.text.replace(/<\/script/gi, "<\\/script"),
  "/* __TEXTURE_EXPORT__ */": embedModule(await readFile("src/texture-export.js", "utf8")),
  "/* __APP_STYLES__ */": styles,
  "/* __LOCALIZATION__ */": embedModule(localizationModule),
  "/* __ARDUINO_FORMAT__ */": embeddedArduinoFormat,
  "/* __ARDUINODON_EXPORT__ */": embedModule(await readFile("src/arduinodon-export.js", "utf8")),
  "/* __SELECTION_TOOLS__ */": embedModule(selectionToolsModule),
  "/* __SCENE_CONSTRAINTS__ */": embedModule(sceneConstraintsModule),
  "/* __SCENE_LOADING__ */": embedModule(await readFile("src/scene-loading.js", "utf8")),
  "/* __TRANSFORM_INPUTS__ */": embedModule(await readFile("src/transform-inputs.js", "utf8")),
  "/* __SCENE_SERIALIZATION__ */": embedModule(sceneSerializationModule),
  "/* __OBJECT_GEOMETRY__ */": embedModule(objectGeometryModule),
  "/* __HISTORY_MANAGER__ */": embedModule(historyManagerModule),
  "/* __KEYBOARD_SHORTCUTS__ */": embedModule(keyboardShortcutsModule),
  "/* __HIERARCHY_TOOLS__ */": embedModule(hierarchyToolsModule),
  "/* __ARRANGEMENT_TOOLS__ */": embedModule(arrangementToolsModule),
  "/* __TEXTURE_PREVIEW__ */": embedModule(texturePreviewModule),
  "/* __TEXTURE_PATTERNS__ */": embedModule(texturePatternsModule),
  "/* __TEXTURE_ASSETS__ */": embedModule(textureAssetsModule),
  "/* __DEVICE_TEXTURES__ */": embedModule(await readFile("src/device-textures.js", "utf8")),
  "/* __DEVICE_PNG__ */": embedModule(await readFile("src/device-png.js", "utf8")),
  "/* __CAMERA_NAVIGATION__ */": embedModule(cameraNavigationModule),
  "/* __GAME_CAMERA__ */": embedModule(gameCameraModule),
};

for (const [marker, source] of Object.entries(embeddedModules)) {
  if (!template.includes(marker)) {
    throw new Error(`Source template is missing marker: ${marker}`);
  }
  template = template.replace(marker, () => source);
}

await writeFile(rootFile, template, "utf8");

console.log(`Built ${rootFile} from ${templateFile}`);
