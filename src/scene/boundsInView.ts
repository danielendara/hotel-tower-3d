import * as THREE from 'three';

const CORNER_SIGNS: ReadonlyArray<readonly [number, number, number]> = [
  [-1, -1, -1],
  [-1, -1, 1],
  [-1, 1, -1],
  [-1, 1, 1],
  [1, -1, -1],
  [1, -1, 1],
  [1, 1, -1],
  [1, 1, 1],
];

export function boxCorners(box: THREE.Box3): THREE.Vector3[] {
  const center = box.getCenter(new THREE.Vector3());
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  return CORNER_SIGNS.map(([sx, sy, sz]) =>
    new THREE.Vector3(
      center.x + half.x * sx,
      center.y + half.y * sy,
      center.z + half.z * sz,
    ),
  );
}

export interface NdcExtents {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  corners: Array<{ x: number; y: number; z: number }>;
}

/** Project all box corners; NDC x/y should stay within [-1, 1] when the tower is fully in frame. */
export function ndcExtentsForBox(
  camera: THREE.PerspectiveCamera,
  box: THREE.Box3,
): NdcExtents {
  const projected = boxCorners(box).map((corner) => {
    const p = corner.clone().project(camera);
    return { x: p.x, y: p.y, z: p.z };
  });
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of projected) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }
  return { minX, maxX, minY, maxY, corners: projected };
}

export function boxFullyInNdc(ext: NdcExtents, pad = 0.02): boolean {
  return (
    ext.minX >= -1 + pad &&
    ext.maxX <= 1 - pad &&
    ext.minY >= -1 + pad &&
    ext.maxY <= 1 - pad
  );
}