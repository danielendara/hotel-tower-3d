/// <reference types="vite/client" />

interface TowerStats {
  calls: number;
  triangles: number;
  renderCount: number;
  pixelRatio: number;
  damping: boolean;
}

interface Window {
  __towerStats?: () => TowerStats;
}