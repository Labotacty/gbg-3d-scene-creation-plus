function placementCsvCell(value) {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[\s\uFEFF]*[=+\-@]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export async function createTextureArchiveEntries(scene, toPng) {
  const files = {};
  const images = new Map();
  const objects = scene.objects ?? [];
  const rows = [[
    "object_number", "object_name", "object_id", "face", "png",
    "tile_width_m", "tile_height_m", "rotation_deg", "flip_x", "flip_y", "body_visible",
  ]];
  let objectNumber = 0;
  for (const object of objects) {
    if (!isArduinoObject(object)) continue;
    objectNumber += 1;
    for (const binding of getTextureBindings(object)) {
      const asset = scene.textureAssets?.[binding.assetId];
      if (!asset?.data) throw new Error("Missing texture asset");
      if (!images.has(asset.data)) {
        const filename = "texture-" + String(images.size + 1).padStart(3, "0") + ".png";
        files[filename] = await toPng(asset.data);
        images.set(asset.data, filename);
      }
      for (const face of binding.faces) {
        rows.push([
          objectNumber, object.name, object.uuid, face, images.get(asset.data),
          binding.sizeX ?? 1, binding.sizeY ?? 1, binding.rotation ?? 0,
          binding.flipX === true, binding.flipY === true, object.textureBodyVisible === true,
        ]);
      }
    }
  }
  if (!images.size) return null;
  const csv = rows.map((row) => row.map(placementCsvCell).join(",")).join("\r\n");
  files["placements.csv"] = new TextEncoder().encode("\uFEFF" + csv + "\r\n");
  return files;
}
