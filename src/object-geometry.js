/** Geometry factory shared by object creation and imported assets. */
export function createObjectGeometryFactory({ THREE }) {
  function createSphereGeometry() {
    const geometry = new THREE.BoxGeometry(1, 1, 1, 32, 32, 32);
    const positions = geometry.attributes.position;
    const vertex = new THREE.Vector3();

    for (let index = 0; index < positions.count; index += 1) {
      vertex.fromBufferAttribute(positions, index).normalize().multiplyScalar(0.5);
      positions.setXYZ(index, vertex.x, vertex.y, vertex.z);
    }
    geometry.computeVertexNormals();
    return geometry;
  }

  function createGeometry(type) {
    if (type === "cube") return new THREE.BoxGeometry(1, 1, 1);
    if (type === "cylinder") {
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 64, 1, false, Math.PI / 4);
    }
    if (type === "sphere") return createSphereGeometry();
    throw new Error(`Unsupported editor object type: ${type}`);
  }

  return { createGeometry };
}
