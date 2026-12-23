/** Shared texture-asset import helpers used by the standalone editor. */
export function mergeTextureAssets(
  target,
  incoming = {},
  createId = (id, attempt) => `${id}-imported-${attempt}`,
) {
  const idMap = new Map();
  for (const [sourceId, asset] of Object.entries(incoming || {})) {
    let targetId = sourceId;
    const existing = target.get(targetId);
    if (existing && (existing.data !== asset?.data || (existing.device === true) !== (asset?.device === true))) {
      let attempt = 1;
      targetId = createId(sourceId, attempt);
      while (target.has(targetId)) {
        attempt += 1;
        targetId = createId(sourceId, attempt);
      }
    }
    if (!target.has(targetId)) target.set(targetId, { ...asset });
    idMap.set(sourceId, targetId);
  }
  return idMap;
}

export function remapImportedTextureBindings(record, idMap) {
  const bindings = Array.isArray(record.texturePreviews)
    ? record.texturePreviews
    : record.texturePreview
      ? [{ ...record.texturePreview, faces: [record.texturePreview.face] }]
      : [];
  return bindings.map((binding) => ({
    ...binding,
    assetId: idMap.get(binding.assetId) || binding.assetId,
    faces: Array.isArray(binding.faces)
      ? [...binding.faces]
      : binding.face
        ? [binding.face]
        : [],
  }));
}
