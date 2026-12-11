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

interface TowerViewState {
  mode: 'overview' | 'exploded' | 'floorIsolate';
  explodeT: number;
  selectedFloor: number | null;
}

interface TowerDebug {
  getState: () => TowerViewState;
  getRenderCount: () => number;
  getStats: () => { calls: number; triangles: number; pixelRatio: number };
  getEnvironment: () => {
    lighting: 'day' | 'dusk';
    windowLightsVisible: boolean;
    windowLightCount: number;
    elevatorPresent: boolean;
    elevatorLevel: number;
    elevatorY: number;
    heroLevel: number;
    heroMeshCount: number;
    tour: { active: boolean; index: number; stops: number };
  };
  getDisplayed: () => { explodeT: number; slide: number };
  readCenterPixels: () => number;
  glNoError: () => boolean;
  selectFloor: (level: number) => void;
  setExplode: (t: number) => void;
  esc: () => void;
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
  __towerCutawayNdc?: () => TowerNdcExtents | null;
  __towerCutawayScreenRect?: () => { x: number; y: number; width: number; height: number } | null;
  __tower?: TowerDebug;
}
