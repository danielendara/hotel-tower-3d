import { TOWER_FLOORS } from '../data/tower-manifest';

function buildSvgPoster(totalHeight: number): string {
  const vbW = 120;
  const vbH = 200;
  const scale = (vbH - 24) / totalHeight;
  let y = vbH - 12;
  const rects: string[] = [];

  const podiumW = 52;
  const towerW = 40;

  for (let i = TOWER_FLOORS.length - 1; i >= 0; i -= 1) {
    const floor = TOWER_FLOORS[i];
    if (!floor) continue;
    const h = floor.heightM * scale;
    const isPodium = floor.level <= 4;
    const w = isPodium ? podiumW : towerW;
    const x = (vbW - w) / 2;
    y -= h;
    const fill =
      floor.archetype === 'mechanical'
        ? '#5a6068'
        : floor.archetype === 'rooftop'
          ? '#8a94a4'
          : '#9aa8b8';
    rects.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#4a5560" stroke-width="0.5"/>`,
    );
  }

  return `<svg class="poster-svg" viewBox="0 0 ${vbW} ${vbH}" role="img" aria-labelledby="poster-title poster-desc" xmlns="http://www.w3.org/2000/svg">
  <title id="poster-title">Hotel tower silhouette</title>
  <desc id="poster-desc">50-floor theoretical hotel tower side elevation</desc>
  <rect width="${vbW}" height="${vbH}" fill="#e8eef5"/>
  ${rects.join('\n  ')}
</svg>`;
}

export function mountFallback(root: HTMLElement): void {
  root.hidden = false;
  let totalH = 0;
  for (const f of TOWER_FLOORS) totalH += f.heightM;

  const listItems = TOWER_FLOORS.map(
    (f) => `<li><span class="floor-level">L${f.level}</span> ${f.label}</li>`,
  ).join('');

  root.innerHTML = `
    <div class="fallback-layout">
      <div class="fallback-poster">${buildSvgPoster(totalH)}</div>
      <section class="fallback-floors" aria-labelledby="floor-list-heading">
        <h2 id="floor-list-heading">All 50 floors</h2>
        <ol class="floor-list">${listItems}</ol>
      </section>
    </div>
  `;
}