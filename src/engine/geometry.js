import * as THREE from 'three';

/**
 * Create a smooth rounded rectangle THREE.Shape centered at (0, 0).
 */
export function createRoundedRectShape(width, height, radius) {
  const w = width / 2;
  const h = height / 2;
  const r = Math.min(radius, w, h);
  const shape = new THREE.Shape();

  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);

  return shape;
}

/**
 * Create a high-segment rounded plane geometry with exact [0, 1] UVs.
 */
export function createCardFaceGeometry(width, height, radius, segments = 48) {
  const shape = createRoundedRectShape(width, height, radius);
  const geom = new THREE.ShapeGeometry(shape, segments);
  const pos = geom.attributes.position;
  const uvs = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs[i * 2] = (x + width / 2) / width;
    uvs[i * 2 + 1] = (y + height / 2) / height;
  }

  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Build a wafer-thin die-cut collectible trading card with clean 3-mesh topology (core / front / back).
 */
export function createCardMeshGroup(materials, dims = {}) {
  const width = dims.cardW || 5.85;
  const height = dims.cardH || 7.8;
  const radius = dims.radius || Number((Math.min(width, height) * 0.052).toFixed(3));
  const cardThickness = 0.016;

  const group = new THREE.Group();

  // 1. Wafer-thin die-cut card stock core
  const coreShape = createRoundedRectShape(width, height, radius);
  const coreGeom = new THREE.ExtrudeGeometry(coreShape, {
    depth: cardThickness,
    bevelEnabled: false,
    curveSegments: 48
  });
  coreGeom.translate(0, 0, -cardThickness / 2);
  const corePos = coreGeom.attributes.position;
  const coreUv = coreGeom.attributes.uv;
  for (let i = 0; i < corePos.count; i++) {
    coreUv.setXY(
      i,
      (corePos.getX(i) + width / 2) / width,
      (corePos.getY(i) + height / 2) / height
    );
  }
  coreUv.needsUpdate = true;
  coreGeom.computeVertexNormals();

  const coreMesh = new THREE.Mesh(coreGeom, materials.metallicBody);
  coreMesh.name = 'card_body';
  group.add(coreMesh);

  // 2. Full-bleed front printed foil/lenticular card face (single-pass unified pipeline)
  const faceZ = cardThickness / 2 + 0.0015;
  const frontGeom = createCardFaceGeometry(width, height, radius, 48);
  const frontMesh = new THREE.Mesh(frontGeom, materials.front);
  frontMesh.position.z = faceZ;
  frontMesh.renderOrder = 0;
  frontMesh.name = 'card_front';
  group.add(frontMesh);

  // 3. Back printed card face
  const backGeom = createCardFaceGeometry(width, height, radius, 48);
  const backMesh = new THREE.Mesh(backGeom, materials.back);
  backMesh.position.z = -faceZ;
  backMesh.rotation.y = Math.PI;
  backMesh.name = 'card_back';
  group.add(backMesh);

  return {
    group,
    dimensions: { width, height, radius, cardThickness, faceZ },
    meshes: {
      core: coreMesh,
      front: frontMesh,
      back: backMesh
    }
  };
}
