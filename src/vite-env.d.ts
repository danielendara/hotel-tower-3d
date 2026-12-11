/// <reference types="vite/client" />

interface TowerStats {
  calls: number;
  triangles: number;
  renderCount: number;
  pixelRatio: number;
  damping: boolean;
}

interface TowerNdcExtents {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  corners: Array<{ x: number; y: number; z: number }>;
}

interface TowerFitLimits {
  fitDistance: number;
  defaultDistance: number;
  minDistance: number;
  maxDistance: number;
  current?: number;
}

interface Window {
  __towerStats?: () => TowerStats;
  __towerZoomLimits?: () => TowerFitLimits & { current: number };
  __towerApplyZoomLimit?: (which: 'min' | 'max') => {
    which: 'min' | 'max';
    distance: number;
    minDistance: number;
    maxDistance: number;
    ndc: TowerNdcExtents;
    fullyInView: boolean;
    cameraY: number;
  };
  __towerNdcExtents?: () => TowerNdcExtents;
}