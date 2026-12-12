import { TOWER_FLOORS } from '../data/tower-manifest';

function buildSvgPoster(totalHeight: number): string {
  const vbW = 120;
  const vbH = 200;
  const scale = (vbH - 24) / totalHeight;
  const rects: string[] = [];

  const podiumW = 52;
  const towerW = 40;

  let y = 12;
  for (const floor of TOWER_FLOORS) {
    const h = floor.heightM * scale;
    const isPodium = floor.level <= 4;
    const w = isPodium ? podiumW : towerW;
    const x = (vbW - w) / 2;
    const fill =
      floor.archetype === 'mechanical'
        ? '#5a6068'
        : floor.archetype === 'rooftop'
          ? '#8a94a4'
          : floor.hero === 'steakhouse' ? '#da9753' : '#9aa8b8';
    rects.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="#4a5560" stroke-width="0.5"/>`,
    );
    y += h;
  }

  return `<svg class="poster-svg" viewBox="0 0 ${vbW} ${vbH}" role="img" aria-labelledby="poster-title poster-desc" xmlns="http://www.w3.org/2000/svg">
  <title id="poster-title">Hotel tower silhouette</title>
  <desc id="poster-desc">50-floor theoretical hotel tower side elevation</desc>
  <rect width="${vbW}" height="${vbH}" fill="#e8eef5"/>
  <g transform="translate(0 ${vbH}) scale(1 -1)">
    ${rects.join('\n    ')}
  </g>
</svg>`;
}

export interface FallbackOptions {
  /** Shown above the poster, e.g. after an unrecoverable WebGL context loss. */
  notice?: string;
}

export function mountFallback(root: HTMLElement, options: FallbackOptions = {}): void {
  root.hidden = false;
  let totalH = 0;
  for (const f of TOWER_FLOORS) totalH += f.heightM;

  const listItems = TOWER_FLOORS.map(
    (f) => `<li><span class="floor-level">L${f.level}</span> ${f.label}</li>`,
  ).join('');

  const notice = options.notice
    ? `<div class="fallback-notice" role="note"><p>${options.notice}</p><button type="button" id="fallback-reload">Reload page</button></div>`
    : '';

  root.innerHTML = `
    ${notice}
    <div class="fallback-layout">
      <div class="fallback-poster">${buildSvgPoster(totalH)}</div>
      <section class="fallback-floors" aria-labelledby="floor-list-heading">
        <h2 id="floor-list-heading">All 50 floors</h2>
        <ol class="floor-list">${listItems}</ol>
      </section>
    </div>
  `;
  root.querySelector('#fallback-reload')?.addEventListener('click', () => window.location.reload());
}

export interface StaticFallbackOptions extends FallbackOptions {
  /** `data-gl` target (the view root) so tests and styles can see the phase. */
  viewRoot?: HTMLElement | null;
}

/**
 * The one way into the static view: startup without WebGL (`?nowebgl`, no
 * WebGL2), a renderer that fails to create, and context-loss timeout or
 * rebuild failure all land here. It hides every live-3D surface (canvas, band
 * labels, GL status, the whole HUD so none of its controls stay tabbable),
 * mounts the poster + floor list once (calling it again re-renders in place,
 * never duplicates), and moves focus into the static view.
 */
export function enterStaticFallback(root: HTMLElement, options: StaticFallbackOptions = {}): void {
  const doc = root.ownerDocument;
  doc.getElementById('tower-canvas')?.classList.add('is-hidden');
  for (const id of ['band-labels', 'gl-status', 'hud']) {
    const el = doc.getElementById(id);
    if (el) el.hidden = true;
  }
  if (options.viewRoot) options.viewRoot.dataset.gl = 'fallback';
  mountFallback(root, options);
  const target =
    root.querySelector<HTMLElement>('.fallback-notice') ?? root.querySelector<HTMLElement>('#floor-list-heading');
  if (target) {
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
}
