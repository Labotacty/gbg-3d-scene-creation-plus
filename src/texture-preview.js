/** Editor-only Game Builder Garage texture preview. */
export function supportsTexturePreview(type) {
  return type === "cube" || type === "cylinder" || type === "sphere";
}

export const TEXTURE_FACE_CONFIGS = {
  "x-": { position: [-0.501, 0, 0], rotation: [0, -Math.PI / 2, 0], axes: ["z", "y"], mirror: [true, false] },
  "x+": { position: [0.501, 0, 0], rotation: [0, Math.PI / 2, 0], axes: ["z", "y"], mirror: [true, false] },
  "y-": { position: [0, -0.501, 0], rotation: [Math.PI / 2, 0, 0], axes: ["x", "z"], mirror: [true, false] },
  "y+": { position: [0, 0.501, 0], rotation: [-Math.PI / 2, 0, 0], axes: ["x", "z"], mirror: [false, true] },
  "z-": { position: [0, 0, -0.501], rotation: [0, Math.PI, 0], axes: ["x", "y"], mirror: [true, false] },
  "z+": { position: [0, 0, 0.501], rotation: [0, 0, 0], axes: ["x", "y"], mirror: [true, false] },
  "x-center": { position: [0, 0, 0], rotation: [0, Math.PI / 2, 0], axes: ["z", "y"] },
  "y-center": { position: [0, 0, 0], rotation: [-Math.PI / 2, 0, 0], axes: ["x", "z"], mirror: [false, true] },
  "z-center": { position: [0, 0, 0], rotation: [0, 0, 0], axes: ["x", "y"] },
};

export function getTextureRepeat(face, scale, sizeX, sizeY) {
  const config = TEXTURE_FACE_CONFIGS[face];
  if (!config) return { x: 1, y: 1 };
  return {
    x: Math.abs(scale[config.axes[0]]) / Math.max(0.1, sizeX),
    y: Math.abs(scale[config.axes[1]]) / Math.max(0.1, sizeY),
  };
}

export function getTextureTransform(face, scale, settings) {
  const repeat = getTextureRepeat(face, scale, settings.sizeX, settings.sizeY);
  const x = settings.flipX ? -repeat.x : repeat.x;
  const y = settings.flipY ? -repeat.y : repeat.y;
  return { repeat: { x, y }, offset: { x: (1 - x) / 2, y: (1 - y) / 2 } };
}

// Correct the centered face coordinates before sampling the rotated tile. The
// editor's Z-reflected world also changes the plane basis on X and Y faces.
// User flips act separately on the image pixels.
export function orientTextureUV(face, u, v) {
  const [mirrorU, mirrorV] = TEXTURE_FACE_CONFIGS[face].mirror ?? [];
  return [mirrorU ? 1 - u : u, mirrorV ? 1 - v : v];
}

// Work in the same local face basis as a cube: X/Y along the image and
// +Z out of the face. The mesh rotation places that basis on the object.
export function createTextureFaceGeometry(THREE, type, face) {
  const planar = type === "cube" || face.endsWith("center");
  const cap = !planar && type === "cylinder" && face.startsWith("y");
  const segments = planar ? 1 : type === "sphere" ? 32 : 16;
  const geometry = cap ? new THREE.CircleGeometry(0.5, 64)
    : new THREE.PlaneGeometry(1, 1, segments, type === "sphere" ? segments : 1);
  if (!planar && !cap) {
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      // Offset the curved shell slightly to prevent z-fighting with the body.
      if (type === "sphere") {
        const factor = 0.501 / Math.hypot(x, y, 0.5);
        position.setXYZ(i, x * factor, y * factor, 0.5 * factor);
      } else {
        const angle = x * Math.PI / 2;
        position.setXYZ(i, 0.501 * Math.sin(angle), y, 0.501 * Math.cos(angle));
      }
    }
  }

  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, ...orientTextureUV(face, uv.getX(i), uv.getY(i)));
  }
  return geometry;
}

export function getDeviceTextureMatrix(face, scale, { sizeX, sizeY, rotation, flipX, flipY }) {
  const [horizontal, vertical] = TEXTURE_FACE_CONFIGS[face].axes;
  const width = Math.abs(scale[horizontal]);
  const height = Math.abs(scale[vertical]);
  const angle = (rotation ?? 0) * Math.PI / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const scaleX = (flipX ? -1 : 1) / (sizeX ?? 1);
  const scaleY = (flipY ? -1 : 1) / (sizeY ?? 1);
  const a = cos * width * scaleX;
  const b = sin * height * scaleX;
  const c = -sin * width * scaleY;
  const d = cos * height * scaleY;
  return [a, b, (1 - a - b) / 2, c, d, (1 - c - d) / 2, 0, 0, 1];
}

export function getTextureBindings(userData = {}) {
  if (Array.isArray(userData.texturePreviews)) {
    return userData.texturePreviews
      .map((binding) => ({
        ...binding,
        faces: [...new Set((binding.faces || []).filter((face) => TEXTURE_FACE_CONFIGS[face]))],
      }))
      .filter((binding) => binding.assetId && binding.faces.length);
  }
  const legacy = userData.texturePreview;
  return legacy?.assetId && TEXTURE_FACE_CONFIGS[legacy.face]
    ? [{ ...legacy, faces: [legacy.face] }]
    : [];
}

/** Later bindings win only on the faces they claim. */
export function applyTextureBinding(bindings, nextBinding) {
  const faces = [...new Set((nextBinding.faces || []).filter((face) => TEXTURE_FACE_CONFIGS[face]))];
  if (!nextBinding.assetId || !faces.length) return getTextureBindings({ texturePreviews: bindings });
  const claimed = new Set(faces);
  const result = getTextureBindings({ texturePreviews: bindings })
    .map((binding) => ({ ...binding, faces: binding.faces.filter((face) => !claimed.has(face)) }))
    .filter((binding) => binding.faces.length);
  result.push({ ...nextBinding, faces });
  return result;
}

export function createTexturePreviewManager({ THREE, getAssetData, isDeviceAsset = () => false }) {
  const baseTextures = new Map();

  function setBaseVisible(object, visible) {
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.filter(Boolean).forEach((material) => {
      material.visible = visible;
    });
  }

  function clearMeshes(object) {
    object.children
      .filter((child) => child.userData.isTexturePreview)
      .forEach((preview) => {
        object.remove(preview);
        preview.geometry.dispose();
        preview.material.map?.dispose();
        preview.material.dispose();
      });
  }

  function loadBaseTexture(assetId) {
    const data = getAssetData(assetId);
    if (!data) return Promise.reject(new Error(`Texture asset not found: ${assetId}`));
    const cached = baseTextures.get(assetId);
    if (cached?.data === data) return cached.texture;
    if (cached) cached.texture.then((texture) => texture.dispose(), () => {});
    const texture = new Promise((resolve, reject) => {
      new THREE.TextureLoader().load(data, resolve, undefined, reject);
    });
    baseTextures.set(assetId, { data, texture });
    return texture;
  }

  function configureMap(map, settings, face, scale) {
    if (settings.device) {
      map.matrixAutoUpdate = false;
      map.matrix.set(...getDeviceTextureMatrix(face, scale, settings));
    } else {
      const transform = getTextureTransform(face, scale, settings);
      map.repeat.set(transform.repeat.x, transform.repeat.y);
      map.offset.set(transform.offset.x, transform.offset.y);
      map.center.set(0.5, 0.5);
      map.rotation = THREE.MathUtils.degToRad(settings.rotation || 0);
    }
    // Cloned textures need an upload even when they use a custom UV matrix.
    map.needsUpdate = true;
  }

  function updateScale(object) {
    object.children
      .filter((child) => child.userData.isTexturePreview && child.material?.map)
      .forEach((preview) => {
        configureMap(
          preview.material.map,
          preview.userData.textureSettings,
          preview.userData.textureFace,
          object.scale,
        );
      });
  }

  async function refresh(object) {
    const refreshToken = Symbol("texture-preview");
    object.userData.texturePreviewToken = refreshToken;
    clearMeshes(object);
    const bindings = getTextureBindings(object.userData);
    const { type } = object.userData;
    if (!supportsTexturePreview(type) || !bindings.length) {
      setBaseVisible(object, true);
      return false;
    }

    setBaseVisible(object, true);
    let created = 0;

    await Promise.all(
      bindings.map(async (binding) => {
        const settings = { ...binding, device: isDeviceAsset(binding.assetId) };
        try {
          const baseTexture = await loadBaseTexture(settings.assetId);
          if (object.userData.texturePreviewToken !== refreshToken) return;
          settings.faces.forEach((face) => {
            const config = TEXTURE_FACE_CONFIGS[face];
            if (!config) return;
            const map = baseTexture.clone();
            map.wrapS = THREE.RepeatWrapping;
            map.wrapT = THREE.RepeatWrapping;
            map.magFilter = THREE.NearestFilter;
            map.minFilter = THREE.NearestFilter;
            map.generateMipmaps = false;
            configureMap(map, settings, face, object.scale);

            const material = new THREE.MeshBasicMaterial({
              map,
              // Treat alpha as a cutout mask so opaque texels participate in
              // the depth buffer. Transparent blending with depthWrite=false
              // caused whole textured objects to appear through each other as
              // the camera changed the transparent-object sort order.
              transparent: false,
              alphaTest: 0.001,
              depthWrite: true,
              side: THREE.DoubleSide,
            });
            const geometry = createTextureFaceGeometry(THREE, type, face);
            const preview = new THREE.Mesh(geometry, material);
            preview.name = `Texture Preview ${face}`;
            preview.userData = {
              isTexturePreview: true,
              textureFace: face,
              textureSettings: {
                sizeX: settings.sizeX,
                sizeY: settings.sizeY,
                rotation: settings.rotation,
                flipX: Boolean(settings.flipX),
                flipY: Boolean(settings.flipY),
                device: settings.device,
              },
            };
            if (type === "cube" || (type === "cylinder" && face.startsWith("y"))) {
              preview.position.fromArray(config.position);
            }
            preview.rotation.fromArray(config.rotation);
            preview.renderOrder = 10;
            object.add(preview);
            created += 1;
          });
        } catch (error) {
          console.warn(error);
        }
      }),
    );

    if (object.userData.texturePreviewToken === refreshToken) {
      setBaseVisible(object, created === 0 || object.userData.textureBodyVisible === true);
    }
    return created > 0;
  }

  function remove(object) {
    delete object.userData.texturePreview;
    delete object.userData.texturePreviews;
    delete object.userData.texturePreviewToken;
    clearMeshes(object);
    setBaseVisible(object, true);
  }

  return { refresh, updateScale, remove };
}
