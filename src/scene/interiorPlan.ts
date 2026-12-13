import { ARCHETYPE_INFO } from '../data/archetype-info';
import type { FloorSpec } from '../data/tower-manifest';
import { CORE_WIDTH, footprint, GUEST_BAYS, RISER, SERVICE, STAIRS, SWIM } from './footprint';

type Shape = 'floor' | 'screen' | 'glass' | 'cushion' | 'box' | 'round' | 'leaf' | 'gold' | 'glow' | 'shadow' | 'water';
// Horizontal coordinates and sizes first, then height above the finished floor.
export type DrawPart = (shape: Shape, tint: number, x: number, z: number, w: number, d: number,
  height: number, bottom?: number, angle?: number) => void;

const stone = 0xffefd3;
const linen = 0xfff9ed;
const ink = 0x20363b;
const bronze = 0xb77c43;
const walnut = 0x744435;
const jade = 0x23605d;
const sage = 0x80a69a;
const wine = 0x8e4342;
const gold = 0xe3b469;
const signs = [-1, 1];

export function furnishFloor(floor: FloorSpec, draw: DrawPart): void {
  const { w, d } = footprint(floor);
  const { archetype, hero, level } = floor;
  const box = draw.bind(null, 'box');
  const cushion = draw.bind(null, 'cushion');
  const disc = draw.bind(null, 'round');
  const trim = draw.bind(null, 'gold', gold);
  const glow = draw.bind(null, 'glow', gold);
  const accent = [jade, 0x31536a, wine][level % 3]!;
  const half = CORE_WIDTH / 2;
  const mechanical = archetype === 'mechanical';

  function shadow(x: number, z: number, width: number, depth: number, y = 0.086) {
    draw('shadow', 0, x, z, width, depth, 0.002, y);
  }

  // A feathered footprint for tall joinery and freestanding furniture.
  function contact(x: number, z: number, width: number, depth: number) {
    const cx = x + .12;
    const cz = z - .15;
    draw('shadow', 0x0000ff, cx, cz,
      Math.min(width + .86, w - 2 * Math.abs(cx)), Math.min(depth + .86, d - 2 * Math.abs(cz)), .002, .089);
  }

  function rug(x: number, z: number, width: number, depth: number, color: number) {
    box(ink, x, z, width, depth, 0.025, 0.018);
    trim(x, z, width - 0.2, depth - 0.2, 0.018, 0.043);
    box(color, x, z, width - 0.35, depth - 0.35, 0.02, 0.061);
    for (const i of signs) for (const j of signs) {
      trim(x + i * (width / 2 - 0.46), z + j * (depth / 2 - 0.46), 0.32, 0.32, 0.012, 0.081, Math.PI / 4);
    }
  }

  function medallion(x: number, z: number, diameter: number) {
    disc(ink, x, z, diameter, diameter, 0.05, 0.02);
    disc(gold, x, z, diameter * 0.94, diameter * 0.94, 0.02, 0.07);
    disc(jade, x, z, diameter * 0.88, diameter * 0.88, 0.02, 0.09);
    for (let i = 0; i < 8; i++) {
      trim(x, z, diameter * (i % 2 ? 0.57 : 0.82), 0.12, 0.012, 0.11, i * Math.PI / 8);
    }
    disc(gold, x, z, diameter * 0.26, diameter * 0.26, 0.025, 0.122);
  }

  function planter(x: number, z: number, size = 1) {
    shadow(x, z, 2 * size, 2 * size);
    disc(ink, x, z, size, size, size * 0.68);
    disc(gold, x, z, size * 1.06, size * 1.06, 0.1, size * 0.68);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + x;
      const reach = size * (i % 2 ? .51 : .85);
      draw('leaf', i % 2 ? 0x52845a : 0x215440, x + Math.cos(a) * reach * .5,
        z + Math.sin(a) * reach * .5, reach, size * .4, size * (i % 2 ? 1.32 : .88), size * .67, -a);
    }
  }

  function readingLamp(x: number, z: number) {
    disc(ink, x, z, 0.57, 0.57, 0.15);
    trim(x, z, 0.12, 0.12, 1.52, 0.15);
    glow(x, z, 0.62, 0.62, 0.52, 1.67);
    trim(x, z, 0.66, 0.66, 0.07, 2.19);
    draw('shadow', gold, x, z, 4.2, 4.2, 0.002, 0.092);
  }

  function sofa(x: number, z: number, back: number, color: number, width = 3.6) {
    contact(x, z, width, 1.26);
    box(walnut, x, z, width, 1.26, 0.28, 0.09);
    cushion(color, x, z + 0.53 * back, width, 0.29, 0.85, 0.37);
    for (const side of signs) {
      box(color, x + side * (width / 2 - 0.14), z, 0.28, 1.26, 0.55, 0.37);
      cushion(color, x + side * (width - 0.62) / 4, z - 0.1 * back, (width - 0.68) / 2, 0.94, 0.28, 0.37);
      cushion(stone, x + side * (width / 2 - 0.58), z + 0.19 * back, 0.41, 0.33, 0.38, 0.65, side * 0.28);
    }
  }

  function table(x: number, z: number, diameter = 1.55, chairs = 0) {
    const span = diameter + (chairs ? 2.3 : .84);
    shadow(x, z, span, span);
    disc(bronze, x, z, 0.54, 0.54, 0.7);
    disc(walnut, x, z, diameter, diameter, 0.13, 0.7);
    disc(stone, x, z, diameter - 0.13, diameter - 0.13, 0.042, 0.83);
    disc(gold, x, z, 0.32, 0.32, 0.28, 0.872);
    for (let i = 0; i < chairs; i++) {
      const a = i * Math.PI * 2 / chairs;
      const radius = diameter / 2 + 0.45;
      const cx = x + radius * Math.sin(a);
      const cz = z + radius * Math.cos(a);
      disc(jade, cx, cz, 0.72, 0.72, 0.53);
      if (archetype === 'meeting') {
        disc(linen, x + Math.sin(a) * 1.08, z + Math.cos(a) * 1.08, .44, .44, .06, .872);
        trim(x + Math.sin(a + .31) * 1.08, z + Math.cos(a + .31) * 1.08, .06, .4, .035, .872, a);
      }
      box(jade, cx + 0.3 * Math.sin(a), cz + 0.3 * Math.cos(a), 0.62, 0.14, 0.54, 0.53, a);
    }
  }

  function salon(x: number, z: number, color: number, withTable = true) {
    rug(x, z, 6.7, 6.5, color);
    for (const side of signs) sofa(x, z + side * 1.92, side, side > 0 ? sage : stone, 4.2);
    if (withTable) table(x, z);
    planter(x - 2.68, z, 0.85);
    readingLamp(x + 2.68, z);
  }

  // Local +Z is the viewing side of the screen. A shallow metal case sits behind the glass.
  function screen(x: number, z: number, width: number, bottom: number, angle = 0, height = width * 0.57) {
    box(ink, x, z, width, 0.1, height, bottom, angle);
    draw('screen', 0x397a83, x + 0.055 * Math.sin(angle), z + 0.055 * Math.cos(angle),
      width * 0.93, 0, height * 0.88, bottom + height * 0.06, angle);
  }

  function terminal(x: number, z: number, bottom: number, angle = 0) {
    trim(x, z, 0.16, 0.14, 0.2, bottom, angle);
    screen(x, z, 0.66, bottom + 0.18, angle);
  }

  function portal(x: number, z: number, side: number) {
    box(ink, x, z, 1.01, 0.13, 1.44);
    box(walnut, x, z - side * 0.05, 0.91, 0.12, 1.37);
    trim(x + 0.32, z - side * 0.13, 0.22, 0.09, 0.06, 0.84);
    box(ink, x + 0.69, z - side * 0.12, 0.27, 0.08, 0.42, 0.91);
    glow(x + 0.69, z - side * 0.17, 0.16, 0.03, 0.08, 1.16);
  }

  // One tiled surface per plate. The cut line through the windows leaves
  // the sill, lower glass, a narrow bronze rail and the mullion stubs.
  draw('floor', 0, 0, 0, w, d, 0, 0.018);
  const nx = Math.round(w / 3);
  const nz = Math.round(d / 3);
  const sill = mechanical ? 0.87 : 0.26;
  for (const side of signs) {
    const x = side * (w / 2 - 0.12);
    const z = side * (d / 2 - 0.12);
    box(ink, x, 0, 0.24, d, sill);
    if (!mechanical) draw('glass', 0, x, 0, d, 0, .8, sill, Math.PI / 2);
    trim(x, 0, .16, d, .066, mechanical ? sill : 1.06);
    const entry = hero === 'grandLobby' && side === 1;
    const rear = hero === 'grandLobby' && side < 0;
    // Leave separate rear portals for discharge and receiving in the cutaway.
    const portals = rear ? [-5.8, 5.8, 20] : entry ? [0] : [];
    const gap = entry ? 4 : 1.2;
    let start = -w / 2 + .2;
    for (const end of [...portals.map(px => px - gap), w / 2 - .2]) {
      const span = end - start;
      const cx = (start + end) / 2;
      start = end + 2 * gap;
      box(ink, cx, z, span, .24, sill);
      if (!mechanical) draw('glass', 0, cx, z, span, 0, .8, sill);
      trim(cx, z, span, .16, .066, mechanical ? sill : 1.06);
    }
    if (rear) for (const px of portals) {
      for (const hand of signs) {
        box(ink, px + hand * 1.2, z, .14, .24, 2.5);
        box(jade, px + hand * .58, z, 1.12, .14, 2.42);
        trim(px + hand * .58, z + .12, .95, .1, .11, 1);
      }
      glow(px, z, 2.48, .24, .12, 2.47);
    }
    if (entry) {
      rug(0, z - 1.96, 7.72, 3.39, jade);
      for (const dx of [-4, 0, 4]) box(ink, dx, z, .25, .24, 2.8);
      trim(0, z, 8.24, .25, .15, 2.8);
      for (const dx of [-2, 2]) {
        draw('glass', 0, dx, z, 3.75, 0, 2.8);
        for (const handle of signs) trim(dx + handle * .22, z, .08, .21, 1.13, .74);
        box(ink, dx, z, .68, .31, .12, 2.81);
      }
    }
    for (let i = 1; i < nz; i++) box(ink, x, (i / nz - 0.5) * d, .15, .12, 1.06);
    for (let i = 0; i <= nx; i++) {
      const px = (i / nx - 0.5) * (w - 0.5);
      if (portals.some(door => Math.abs(door - px) < gap + .1)) continue;
      box(walnut, px, z, 0.18, 0.23, 1.1);
      if (!mechanical && i % 2 === 0) {
        glow(px, z, 0.22, 0.22, 0.21, 1.1);
        trim(px, z, 0.25, 0.25, 0.05, 1.31);
      }
    }

    // Twin lift portals, ribbed stone jambs and illuminated transoms.
    for (const door of signs) {
      const dx = door * 1.48;
      box(bronze, dx, side * (half + 0.06), 2.12, 0.12, 2.23);
      for (const panel of signs) {
        box(0x57666a, dx + panel * 0.46, side * (half + 0.14), 0.87, 0.07, 2.02);
      }
      glow(dx, side * (half + 0.14), 0.91, 0.09, 0.12, 2.08);
    }
    // Destination dispatch panel between the lift doors.
    screen(0, side * (half + 0.12), 0.68, 1.06, side < 0 ? Math.PI : 0);
    for (let i = -5; i <= 5; i++) box(stone, side * (half + 0.06), i * 0.62, 0.13, 0.28, 2.3);
  }
  box(walnut, 0, 0, 6.7, 6.7, 0.1, 2.47);
  box(ink, 0, 0, 6.3, 6.3, 0.08, 2.57);
  // Inlaid dial on the cut face of the core. Segment masks run clockwise from the top.
  disc(gold, 0, 0, 5.7, 5.7, .06, 2.65);
  disc(hero === 'steakhouse' ? 0x622636 : jade, 0, 0, 5.44, 5.44, .06, 2.71);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    trim(2.45 * Math.sin(a), 2.45 * Math.cos(a), .09, i % 3 ? .19 : .4, .03, 2.77, a);
  }
  const digits = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
  for (const side of signs) {
    const digit = digits[side < 0 ? Math.floor(level / 10) : level % 10]!;
    const x = side * .81;
    for (const [i, bit] of [1, 64, 8].entries()) {
      if (digit & bit) glow(x, (i - 1) * 1.18, 1.02, .17, .04, 2.77);
    }
    for (const half of signs) {
      if (digit & (half < 0 ? 32 : 16)) glow(x - .56, half * .59, .17, 1, .04, 2.77);
      if (digit & (half < 0 ? 2 : 4)) glow(x + .56, half * .59, .17, 1, .04, 2.77);
    }
  }

  function bed(x: number, z: number, head: number, color: number) {
    contact(x, z, 2.44, 2.26);
    box(walnut, x, z, 2.24, 2.04, 0.36);
    cushion(linen, x, z, 2.18, 1.98, 0.36, 0.36);
    trim(x - head * .9, z, .055, 2.02, .035, .8);
    glow(x + head * 1.06, z, .04, 2.75, .07, 1.22);
    draw('shadow', gold, x + head * .62, z, 1.8, 4, .002, .093);
    box(color, x - head * 0.59, z, 0.74, 2.02, 0.08, 0.72);
    box(walnut, x + head * 1.16, z, 0.17, 2.84, 1.38);
    trim(x + head * 1.16, z, 0.18, 2.87, 0.07, 1.38);
    for (const side of signs) {
      cushion(stone, x + head * 0.71, z + side * 0.46, 0.48, 0.81, 0.18, 0.72);
      box(bronze, x + head * 0.83, z + side * 1.3, 0.5, 0.5, 0.58);
      glow(x + head * 0.83, z + side * 1.3, 0.34, 0.34, 0.39, 0.58);
    }
  }

  function guestRooms(count: number) {
    const pitch = w / GUEST_BAYS;
    const hall = half + 3.5;
    const depth = d / 2 - hall;
    for (const side of signs) {
      rug(0, side * 5.2, count * pitch - 0.5, 2.08, accent);
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5 - count / 2) * pitch;
        const z = side * (hall + depth / 2);
        const featured = hero === 'standardRoom' && i === count - 2 && side === 1;
        const fabric = featured ? wine : (i + level) % 2 ? jade : (accent === jade ? 0x426179 : accent);
        contact(x, side * hall, pitch - .4, .18);
        contact(x + .74, side * 10.08, 2.72, .15);
        contact(x - 1.7, side * 13.8, .7, 2.6);
        box(featured ? bronze : 0xb3896d, x, z, pitch - 0.2, depth - 0.3, 0.045, 0.018);
        // Entry closet, with enough clearance to walk past the bathroom.
        box(walnut, x - 2.53, side * 8.78, .52, 2.19, 1.49);
        trim(x - 2.25, side * 8.78, .07, .07, .76, .44);
        portal(x - pitch / 2 + .55, side * hall, side);
        box(walnut, x + 0.55, side * hall, pitch - 1.1, 0.18, 1.48);
        trim(x + 0.55, side * hall, pitch - 1.1, 0.19, 0.055, 1.48);
        if (i > 0 || count < GUEST_BAYS) box(stone, x - pitch / 2, z, 0.16, depth, 1.74);
        if (i === count - 1 && count < GUEST_BAYS) box(stone, x + pitch / 2, z, 0.16, depth, 1.74);
        box(fabric, x + 0.44, side * 12.7, 3.12, 3.44, 0.02, 0.063);
        bed(x + 0.8, side * 12.7, 1, fabric);
        box(walnut, x - 1.7, side * 13.8, 0.7, 2.6, 0.8);
        disc(jade, x - 0.93, side * 13.92, 0.66, 0.66, 0.56);
        // Media wall, charging pad and desk tablet opposite the bed.
        box(ink, x - 2.04, side * 12.03, .16, 1.88, 1.6);
        screen(x - 1.93, side * 12.03, 1.68, .93, Math.PI / 2);
        box(ink, x - 1.62, side * 13.83, .41, .66, .04, .8);
        trim(x - 1.65, side * 14.82, .38, .38, .05, .8);
        if ((i + level + side) % 3 === 0) {
          box(ink, x - 1.68, side * 14.6, .39, .58, .1, .8);
        }
        // Upholstered window bench beyond the bed.
        box(walnut, x, side * 16.35, 3, .85, .36);
        cushion(fabric, x, side * 16.35, 2.98, .83, .18, .36);
        // Gathered drapery at the edges of the window bay.
        for (const edge of signs) {
          for (let j = 0; j < 3; j++) {
            box(j % 2 ? 0xb28c62 : stone, x + edge * (pitch / 2 - .6 + j * .18), side * 17.59, .18, .31, 1.56, .06);
          }
        }
        box(0x85ada7, x + 0.74, side * 8.6, 2.65, 2.86, 0.02, 0.063);
        disc(linen, x + .06, side * 7.6, .65, .5, .11, .9);
        trim(x + .07, side * 7.29, .1, .14, .32, .9);
        box(0x99c3c6, x + .06, side * 7.12, .82, .08, .52, 1.05);
        disc(linen, x + .05, side * 9.48, .63, .81, .51);
        if (featured) {
          box(sage, x + 1.25, 8.45, .94, 1.74, .04, .57);
        } else {
          box(ink, x + 0.74, side * 10.08, 2.72, 0.15, 1.26);
          box(stone, x - 0.62, side * 8.11, 0.14, 2.1, 1.26);
          box(linen, x + 1.29, side * 8.5, 1.1, 2, 0.55);
          box(sage, x + 1.29, side * 8.5, 0.81, 1.7, 0.04, 0.55);
          box(walnut, x + 0.06, side * 7.61, 0.91, 0.72, 0.9);
        }
      }
    }
  }

  function boardroom(x: number, z: number, hasTable = false) {
    rug(x, z, 8.3, 6.3, jade);
    contact(x, z, 6.4, 3.88);
    if (!hasTable) box(walnut, x, z, 6, 2, 0.82);
    trim(x, z, 5.64, 0.2, 0.03, 0.82);
    disc(ink, x, z, .49, .49, .11, .85);
    const angle = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    const end = x + Math.sign(x) * 3.85;
    box(ink, end, z, .22, 4.4, 2.62);
    screen(end - Math.sign(x) * .17, z, 3.55, .44, angle);
    disc(gold, end, z, .32, .32, .17, 2.62);
    for (const side of signs) for (let i = -2; i <= 2; i++) {
      const px = x + i * 1.13;
      box(ink, px, z + 1.6 * side, 0.76, 0.75, 0.52);
      box(ink, px, z + 1.92 * side, 0.76, 0.16, 0.58, 0.52);
      box(ink, px, z + 0.6 * side, 0.6, 0.43, 0.03, 0.82);
      box(0x98ced0, px, z + 0.6 * side, 0.49, 0.32, 0.02, 0.85);
    }
  }

  // A small grand with a curved tail, lacquer rim and brass music rest.
  function piano(x: number, z: number) {
    const lacquer = 0x172226;
    disc(ink, x, z, 5.4, 5.4, .045, .025);
    disc(gold, x, z, 5.23, 5.23, .018, .07);
    disc(wine, x, z, 5.08, 5.08, .015, .088);
    for (const side of signs) box(lacquer, x + side * .8, z + .5, .16, .16, .79, .1);
    box(lacquer, x - .32, z - 1.22, .16, .16, .79, .1);
    box(lacquer, x, z, 1.98, 1.62, .43, .81);
    disc(lacquer, x - .3, z - 1.06, 1.36, 1.57, .43, .81);
    trim(x, z + .83, 1.98, .06, .075, 1.11);
    box(linen, x, z + .96, 1.79, .29, .095, .89);
    for (let i = -10; i <= 10; i++) {
      if (i % 4) box(ink, x + i * .082, z + .92, .046, .18, .06, .98);
    }
    trim(x, z + .58, 1.15, .09, .28, 1.24);
    box(lacquer, x, z + 1.68, 1.15, .54, .38, .1);
    cushion(jade, x, z + 1.68, 1.16, .56, .15, .48);
  }

  function steakhouse() {
    const velvet = 0x92273a;
    const mahogany = 0x54252a;
    const copper = 0xcc6938;

    function setting(x: number, z: number, angle: number, chair: boolean) {
      const dx = Math.sin(angle), dz = Math.cos(angle);
      disc(linen, x, z, 0.46, 0.46, 0.05, 0.89);
      trim(x + dz * 0.29, z - dx * 0.29, 0.05, 0.36, 0.035, 0.89, angle);
      if (chair) {
        box(walnut, x + dx * 0.83, z + dz * 0.83, 0.8, 0.76, 0.42, 0.08, angle);
        box(velvet, x + dx * 0.83, z + dz * 0.83, 0.82, 0.78, 0.17, 0.5, angle);
        box(velvet, x + dx * 1.16, z + dz * 1.16, 0.82, 0.16, 0.69, 0.54, angle);
      }
    }

    function candle(x: number, z: number) {
      trim(x, z, 0.24, 0.24, 0.2, 0.89);
      glow(x, z, 0.18, 0.18, 0.32, 1.09);
    }

    function supper(x: number, z: number, booth = false) {
      shadow(x, z, 5, 5);
      disc(bronze, x, z, 0.67, 0.67, 0.7);
      disc(gold, x, z, 2.22, 2.22, 0.12, 0.7);
      disc(mahogany, x, z, 2.14, 2.14, 0.07, 0.82);
      candle(x, z);
      for (let i = 0; i < 4; i++) {
        const a = Math.PI * (0.25 + i / 2);
        setting(x + 0.68 * Math.sin(a), z + 0.68 * Math.cos(a), a, !booth || Math.cos(a) < 0);
      }
      if (!booth) return;
      // A low, brass-edged fan of velvet panels follows the window side of each table.
      for (let i = -4; i <= 4; i++) {
        const a = i * Math.PI / 9;
        const dx = Math.sin(a), dz = Math.cos(a);
        box(velvet, x + dx * 1.72, z + dz * 1.72, 0.69, 0.95, 0.58, 0.08, a);
        box(mahogany, x + dx * 2.12, z + dz * 2.12, 0.78, 0.24, 1.28, 0.08, a);
        box(velvet, x + dx * 1.97, z + dz * 1.97, 0.67, 0.18, 0.65, 0.66, a);
        trim(x + dx * 2.12, z + dz * 2.12, 0.8, 0.27, 0.06, 1.36, a);
      }
    }

    // Arrivals face a clear axis from the guest bank to the skyline.
    // Host and waiting seats flank it, leaving a walk-through behind both.
    piano(17.2, 0);
    medallion(0, 8, 5.2);
    terminal(-4.8, 8, 1.26);
    for (let i = -4; i <= 4; i++) trim(-4.8 + i * .27, 7.41, .08, .08, 1.01);
    rug(5.6, 7.85, 5.9, 3.5, jade);
    sofa(5.6, 8.93, 1, velvet, 4.6);
    for (const x of [4.45, 6.75]) table(x, 7.28, .88);

    for (const side of signs) {
      planter(side * 9.45, 7.75, .9);
      readingLamp(side * 1.9, 14.3);
    }
    // Two wings share the window promenade. Leave the turning space at
    // the west stair open and put the linen stations against the facade.
    for (const side of signs) {
      rug(side * 11.2, 14.35, 21.3, 6.1, jade);
      for (const x of [4, 11, 18]) supper(side * x, 14, true);
      for (const x of [7.5, 14.5]) readingLamp(side * x, 15.2);
      for (const x of [12.5, 19.5]) {
        rug(side * x, 7.75, 5.1, 4.3, mahogany);
        supper(side * x, 7.75);
      }
      planter(side * 21.3, 15, 1.25);
      terminal(side * 5.45, -10, 1.26, Math.PI);
      const x = side * 21.8;
      box(walnut, x, 0, .86, 2.7, 1.02);
      trim(x, 0, .92, 2.78, .06, 1.02);
      for (let i = -1; i <= 1; i++) disc(linen, x, i * .78, .59, .59, .16, 1.08);
    }
    // The cross-aisle from the service lifts feeds the pass on the east.
    // Preparation and wash-up stay behind the rail, out of the guest queue.
    for (const side of signs) {
      const x = side * 8.93;
      box(ink, x, -13.2, 1.08, 6.9, 1);
      box(stone, x, -13.2, 1.14, 7, .11, 1);
      for (let i = 0; i < 3; i++) {
        const z = -11.1 - i * 2;
        if (side > 0) {
          box(ink, x, z, .8, 1.39, .04, 1.11);
          trim(x + .44, z, .09, .11, .36, 1.11);
        } else disc(linen, x, z, .63, .63, .24, 1.11);
      }
    }
    contact(0, -10, 12, 1.4);
    contact(0, -14, 6.6, 2.2);
    contact(-16, -12.4, 5.4, 1.8);
    contact(16, -13, 6.2, 2.5);
    // Open kitchen, glowing coal bed, stepped extraction hood and chef's rail.
    rug(0, -13.4, 15.6, 7.8, ink);
    box(walnut, 0, -16.2, 14, 1.6, 1);
    box(stone, 0, -16.2, 14.2, 1.7, 0.12, 1);
    for (const side of signs) {
      box(ink, side * 5.2, -16.2, 2.4, 1, 0.04, 1.12);
      box(copper, side * 3.4, -14.4, 0.4, 1.5, 2.8);
    }
    box(ink, 0, -14, 6.6, 2.2, 1.1);
    glow(0, -13.9, 6.3, 1.8, 0.12, 1.1);
    for (let i = -12; i <= 12; i++) box(ink, i * 0.25, -13.9, 0.11, 1.85, 0.1, 1.22);
    for (let i = 0; i < 4; i++) {
      box(copper, 0, -14.4, 7.6 - i, 2.6 - i * 0.4, 0.34, 2.8 + i * 0.34);
      trim(0, -14.4, 7.7 - i, 2.7 - i * 0.4, 0.07, 2.8 + i * 0.34);
    }
    // Heat lamps over the pass, carried by a brass gantry.
    for (const side of signs) trim(side * 4.91, -10.48, .12, .12, 1.07, 1.26);
    trim(0, -10.48, 9.96, .14, .12, 2.3);
    for (let i = -3; i <= 3; i++) {
      disc(copper, i * 1.42, -10.48, .52, .52, .29, 2.04);
      glow(i * 1.42, -10.48, .34, .34, .09, 1.95);
      disc(bronze, i * 1.6, -8.85, 0.38, 0.38, 0.69);
      disc(velvet, i * 1.6, -8.85, 0.81, 0.81, 0.19, 0.69);
      disc(linen, i * 1.6, -9.7, 0.5, 0.5, 0.05, 1.26);
    }

    // Wine library with backlit shelves and tasting island.
    rug(-16, -13.1, 11.2, 8.7, jade);
    box(mahogany, -16, -16.4, 8, 0.7, 3.1);
    for (let row = 0; row < 3; row++) {
      const y = 0.4 + row * 0.86;
      trim(-16, -15.94, 8, 0.64, 0.1, y);
      glow(-16, -16, 7.9, 0.08, 0.65, y + 0.1);
      for (let i = -6; i <= 6; i++) {
        const x = -16 + i * 0.57;
        box(i % 3 ? jade : mahogany, x, -15.8, 0.29, 0.24, 0.42, y + 0.1);
        trim(x, -15.8, 0.13, 0.13, 0.2, y + 0.52);
      }
    }
    box(walnut, -16, -12.4, 5.2, 1.6, 1);
    box(stone, -16, -12.4, 5.4, 1.8, 0.12, 1);
    for (let i = -2; i <= 2; i++) disc(velvet, -16 + i, -11, 0.78, 0.78, 0.76);

    rug(16, -13.1, 11.2, 8.7, mahogany);
    box(walnut, 16, -13, 6, 2.3, 0.75);
    trim(16, -13, 6.2, 2.5, 0.08, 0.75);
    box(jade, 16, -13, 6.1, 2.4, 0.06, 0.83);
    for (const side of signs) {
      for (const x of [13.9, 15.3, 16.7, 18.1]) setting(x, -13 + side * 0.8, side > 0 ? 0 : Math.PI, true);
      candle(16 + side * 1.5, -13);
      for (let i = 0; i < 7; i++) trim(side * 10, -9.3 - i * 1.2, 0.32, 0.16, 2.6);
    }
    // Slatted privacy screen, leaving the west end open for service.
    box(mahogany, 18, -9.35, 5.8, 0.26, 0.72);
    for (let i = 0; i < 13; i++) trim(15.3 + i * 0.45, -9.35, 0.11, 0.24, 1.43, 0.72);
    box(walnut, 18, -9.35, 5.8, 0.3, 0.1, 2.15);
    for (const x of [12.5, 20]) planter(x, -16, 1.1);
  }

  function kiosk(x: number, z: number, angle: number) {
    shadow(x, z, 2, 1.65);
    box(ink, x, z, 1.1, .74, .13, .02, angle);
    box(walnut, x, z, .79, .5, .97, .15, angle);
    trim(x, z, 1, .61, .09, 1.12, angle);
    screen(x, z, 1.38, 1.21, angle);
  }

  // Floating shelves, lit from beneath, with alternating green and amber bottles.
  function bottleWall(x: number, z: number, columns: number) {
    const width = columns * .56 + .2;
    for (let row = 0; row < 2; row++) {
      const y = 1.24 + row * .8;
      trim(x, z, width, .54, .08, y);
      glow(x, z + .21, width, .1, .055, y - .055);
      for (let i = 0; i < columns; i++) {
        const px = x + (i - columns / 2 + .5) * .56;
        const h = .34 + .05 * ((i + row) % 3);
        const glass = (i + row) % 3 ? jade : 0x93472c;
        disc(glass, px, z, .25, .25, h, y + .08);
        disc(glass, px, z, .12, .12, .18, y + .08 + h);
        box(stone, px, z + .12, .17, .03, .15, y + .16);
      }
    }
  }

  // Cut the enclosures below eye level to expose the folded flights. Each
  // symbol depicts one typical half-storey, including on double-height levels.
  for (const { x, w, d, entry } of STAIRS) {
    box(ink, x, 0, w, d, .1);
    for (const side of signs) {
      const edge = x + side * (w / 2 - .1);
      if (x > 0 && side < 0) {
        // Door directly from the service landing to the east stair.
        box(stone, edge, .9, .2, 4.6, 1.65);
        box(jade, edge, -2.1, .2, 1.4, 1.65);
        box(stone, edge, -3, .2, .4, 1.65);
      } else box(stone, edge, 0, .2, d, 1.65);
      trim(edge, 0, .21, d, .055, 1.65);
    }
    box(stone, x, -entry * 3.1, w - .4, .2, 1.65);
    box(stone, x + .7, entry * 3.1, 2, .2, 1.65);
    box(jade, x - 1, entry * 3.1, 1.4, .18, 1.65);
    glow(x - 1, entry * 3.1, .94, .21, .09, 1.65);
    box(sage, x, -entry * 2.25, 3.4, 1.5, 1.8);
    box(sage, x - .84, entry * 2.25, 1.6, 1.5, .12);
    for (let i = 0; i < 10; i++) {
      const z = entry * (1.35 - i * .3);
      box(linen, x - .84, z, 1.58, .3, (i + 1) * 1.8 / 11);
      box(sage, x + .84, z, 1.58, .3, 1.8 - (i + 1) * 1.8 / 11);
    }
    trim(x, 0, .1, 3.1, 1.87);
  }

  // Split vertical utility chase between the two west stair enclosures.
  box(ink, RISER.x, 0, RISER.w, RISER.d, 1.6);
  for (const end of signs) {
    box(bronze, RISER.x, end * 1.6, 1, 3, .06, 1.6);
    for (let i = -3; i <= 3; i++) box(ink, RISER.x, end * 1.6 + i * .33, .74, .18, .04, 1.66);
  }

  // Twin back-of-house cars opening onto a shared landing beside the east stair.
  const bank = SERVICE;
  box(ink, bank.x, 1.65, bank.w, 3.1, 2.34);
  rug(bank.x, -1.55, bank.w, 3.3, sage);
  box(stone, 3.7, -1.6, .2, 3.4, 1.34);
  for (const side of signs) {
    box(stone, bank.x + side * 1.72, -3.3, 1.86, .2, 1.34);
    box(jade, bank.x + side * .39, -3.3, .76, .16, 1.34);
  }
  box(stone, 9, -3.3, .2, .2, 1.34);
  trim(bank.x, -3.3, bank.w, .21, .05, 1.34);
  for (let i = 0; i < bank.cars; i++) {
    const pitch = bank.w / bank.cars;
    const x = bank.x - bank.w / 2 + (i + .5) * pitch;
    box(jade, x, 1.65, pitch - .27, 2.78, .1, 2.34);
    for (const side of signs) box(bronze, x + side * .48, .04, .92, .12, 2.06);
    glow(x, .03, 1.62, .14, .08, 2.17);
    for (let j = -2; j <= 2; j++) trim(x, 1.65 + j * .38, 1.35, .12, .045, 2.44);
  }

  // Fluted stone on the guest-facing back of the service shafts.
  for (let i = -6; i <= 6; i++) {
    const x = bank.x + i * .38;
    box(stone, x, 3.24, .25, .13, 2.3);
    if (i % 3 === 0) glow(x, 3.32, .08, .045, 1.68, .34);
  }

  function poolWing() {
    const { x, z, w, d } = SWIM;
    // A separate wet wing beyond the lobby columns, with changing and plant bays.
    for (const [cz, depth] of [[-8.9, 31.8], [17.9, 13.8]] as const) {
      box(jade, -21.95, cz, .22, depth, 2.45);
      trim(-21.95, cz, .25, depth, .09, 2.45);
    }
    for (const end of signs) {
      box(jade, -21.95, 9 + end, .18, 1.97, 2.32);
      trim(-21.8, 9 + end * .25, .11, .11, .97, .78);
    }
    for (let i = -6; i <= 2; i++) trim(-21.81, i * 2, .09, .11, 2.45);
    // Sheltered daybeds sit beyond the wet deck.
    for (const dx of [-3, 0, 3]) {
      box(walnut, x + dx, 21.3, 1.55, 3.7, .3);
      cushion(sage, x + dx, 21.3, 1.5, 3.65, .22, .3);
      cushion(linen, x + dx, 22.6, 1.38, .69, .18, .52);
    }
    box(stone, x - .8, -13.25, 7.6, .24, 2.45);
    box(jade, x + 3.8, -13.25, 1.6, .22, 2.45);
    box(ink, x, -16.25, 8.7, 5.5, .2);
    for (const dx of [-2.7, 0, 2.7]) {
      disc(sage, x + dx, -16.25, 2, 2, 1.65, .2);
      disc(bronze, x + dx, -16.25, 2.08, 2.08, .14, 1.85);
    }
    trim(x, -16.25, 6, .22, .2, 1.99);
    box(jade, x, z, w + .55, d + .55, .05);
    draw('water', 0, x, z, w, d, 0, .055);
    // Deck lift and ladder at opposite ends.
    disc(bronze, x + 2.94, 2, .39, .39, 1.24);
    trim(x + 2.44, 2, 1.17, .14, .14, 1.24);
    box(linen, x + 1.94, 2, .64, .76, .14, .58);
    box(linen, x + 2.21, 2, .1, .76, .64, .69);
    for (const dx of [-.48, .48]) {
      for (const cz of [-11.11, -11.9]) trim(x + dx, cz, .08, .08, .86);
      trim(x + dx, -11.5, .08, .88, .08, .86);
    }
    for (const dx of [-3.65, 3.65]) for (const cz of [-10, -5, 0, 5]) planter(x + dx, cz, .85);
    for (const dx of [-3, 0, 3]) {
      box(walnut, x + dx, 15.3, 2.9, 6, .12);
      box(stone, x + dx - 1.45, 15.3, .16, 6, 1.88);
      cushion(sage, x + dx, 17, 2.44, .9, .49, .12);
      for (const hand of signs) box(jade, x + dx + hand * .64, 13, 1.22, .74, 1.89, .12);
    }
  }

  if (hero === 'steakhouse') return steakhouse();
  switch (archetype) {
    case 'standardGuest':
      guestRooms(GUEST_BAYS);
      planter(-21, 0, 1.3);
      // Linen storage beside the service bank, clear of the cross corridor.
      box(walnut, 21.92, 0, .85, 5.6, 1.98);
      for (let i = -2; i <= 2; i++) {
        box(jade, 21.45, i * 1.08, .1, 1.01, 1.84, .07);
        trim(21.34, i * 1.08 + .32, .1, .07, .53, .9);
      }
      break;
    case 'club':
      guestRooms(ARCHETYPE_INFO.club.rooms / 2);
      for (const side of signs) {
        for (const z of [-14, -8, 8, 14]) table(side * 19.85, z, 1.65, 4);
        for (let i = -3; i <= 3; i++) {
          box(walnut, side * 22.24, i * 1.09, 0.73, 1.02, 1.88);
          for (const y of [.72, 1.31]) {
            box(ink, side * 21.86, i * 1.09, .07, .91, .51, y);
            for (let j = -2; j <= 2; j++) {
              box([stone, wine, jade][(i + 5 + j) % 3]!, side * 21.8, i * 1.09 + j * .16,
                .15, .13, .42 - .04 * Math.abs(j), y);
            }
          }
          trim(side * 22.24, i * 1.09, 0.81, 1.06, 0.1, 1.88);
        }
      }
      break;
    case 'suite': {
      const count = ARCHETYPE_INFO.suite.rooms / 2;
      const pitch = (w - 4) / count;
      for (const side of signs) {
        rug(0, side * 5.17, w - 4, 1.36, jade);
        for (let i = 0; i < count; i++) {
          const x = (i - 1) * pitch;
          const z = side * 11.5;
          rug(x, z, pitch - 0.3, 9.6, accent);
          box(stone, x - pitch / 2, z, 0.19, 9.6, 1.84);
          if (i === count - 1) box(stone, x + pitch / 2, z, 0.19, 9.6, 1.84);
          box(walnut, x - 0.68, side * 6.71, pitch - 1.42, 0.19, 1.64);
          box(stone, x, side * 12.5, 0.18, 4.6, 1.55);
          bed(x - 3.2, side * 12.8, -1, jade);
          portal(x + pitch / 2 - .74, side * 6.71, side);
          screen(x - .15, side * 12.8, 2.07, .62, -Math.PI / 2);
          screen(x + .15, side * 12.8, 2.07, .62, Math.PI / 2);
          // Dressing cabinets beside the bath and a window writing desk.
          box(walnut, x - 5.38, side * 8.44, .82, 2.94, 1.78);
          box(stone, x - 2.9, side * 15.7, 3.1, .76, .78);
          disc(jade, x - 2.9, side * 14.93, .67, .67, .48);
          // Keep the route from the suite entrance to the bedroom clear.
          box(walnut, x - 1.32, side * 7.22, 1.78, .73, .87);
          box(stone, x - 1.32, side * 7.22, 1.83, .79, .06, .87);
          for (const end of signs) disc(linen, x - 1.32 + end * .44, side * 7.22, .65, .55, .12, .93);
          box(0x99c3c6, x - 1.32, side * 6.85, 1.78, .09, .72, 1.04);
          glow(x - 1.32, side * 6.85, 1.82, .15, .075, 1.76);
          disc(linen, x - .92, side * 9.41, .62, .81, .51);
          sofa(x + 3.1, side * 14.6, side, stone, 3.42);
          table(x + 3.1, side * 12.95, 1.05);
          table(x + 2.9, side * 8.62, 1.38, 4);
          if (!(hero && i === 0 && side === 1)) {
            box(jade, x - 3.2, side * 9.92, 3.6, 0.19, 1.5);
            box(linen, x - 3.2, side * 8.45, 2.24, 1.21, 0.59);
            box(sage, x - 3.2, side * 8.45, 1.96, 0.94, 0.05, 0.59);
          }
        }
        for (const z of [-11, -4, 4, 11]) planter(side * 19.04, z, 0.82);
      }
      break;
    }
    case 'lobby':
      if (hero) {
        poolWing();
        piano(-13.4, 17.6);
        sofa(-17.1, 20.8, 1, jade, 4.2);
        sofa(-13.4, 22, 1, wine, 3.4);
        // Reflecting pool and stepped illuminated glass sculpture on the arrival axis.
        disc(ink, 0, -11.3, 6.2, 6.2, .35, .16);
        disc(gold, 0, -11.3, 5.99, 5.99, .06, .51);
        draw('water', 0, 0, -11.3, 5.72, 5.72, 0, .58);
        for (let i = -4; i <= 4; i++) {
          const h = 4.35 - Math.abs(i) * .74;
          const z = -11.3 + Math.cos(i * .85) * .52;
          box(jade, i * .39, z, .35, .54, h, .58);
          glow(i * .39, z + .28, .15, .04, h - .1, .68);
          trim(i * .39, z, .38, .59, .1, h + .58);
        }
        for (const x of [-12, -10, -8]) terminal(x, 8.5, 1.26);
        bottleWall(10, 6.62, 11);
        terminal(-10, -10, 1.26);
      }
      for (const side of signs) {
        medallion(0, side * 11.3, 9);
        kiosk(side * 5.3, hero ? 17.9 : -6.4, -side * .35);
        if (!hero) {
          // Mezzanine reading bays beyond the cafe tables.
          for (const z of [-20, 20]) sofa(side * 11, z, Math.sign(z), jade, 5.6);
        }
        if (hero) contact(side * 10, 8.5, 7.3, 1.4);
        if (hero && side < 0) {
          rug(-10, -10, 6.8, 6.4, wine);
          sofa(-10, -12, -1, stone);
          for (const x of [-12.7, -7.3]) readingLamp(x, -10);
          for (const x of [-11, -9]) disc(jade, x, -8.6, 0.86, 0.86, 0.61);
        } else salon(side * 10, -10, side > 0 ? jade : wine);
        for (const z of [-15, 0, 15]) {
          if (hero && side < 0) continue;
          if (hero && z === -15) {
            // Receiving counter and storage on the service side of the arrival hall.
            box(stone, 24, -7, 11, .24, 2.4);
            for (const x of [17.3, 24.6, 28.6]) {
              box(walnut, x, -16, 2.2, 1.5, 2.42);
              box(jade, x, -11, 2.8, 1.2, .94);
            }
          } else if (hero) salon(side * 25, z, jade);
          else {
            rug(side * 25, z, 7, 7, wine);
            table(side * 25, z, 3, 6);
          }
        }
        for (const z of [-20, -7, 7, 20]) {
          const x = side * 19.7;
          const h = floor.heightM - 1.4;
          shadow(x + .29, z - .48, 3.25, 3.8);
          disc(ink, x, z, 1.64, 1.64, 0.46);
          disc(stone, x, z, 1.12, 1.12, h, 0.46);
          for (let i = 0; i < 8; i++) {
            const a = i * Math.PI / 4;
            trim(x + Math.sin(a) * .56, z + Math.cos(a) * .56, .085, .08, h, .46, a);
          }
          disc(gold, x, z, 1.55, 1.55, 0.22, h + 0.46);
          disc(ink, x, z, 1.83, 1.83, 0.19, h + 0.68);
        }
        if (hero) {
          for (let i = -5; i <= 5; i++) {
            trim(side * 10 + i * 0.6, 9.1, 0.16, 0.1, 1.03);
            glow(side * 10 + i * 0.6, 6.21, 0.13, 0.13, 1.8 - Math.abs(i) * 0.17, 0.58);
          }
          for (let i = -2; i <= 2; i++) disc(wine, 10 + i * 1.31, 9.98, 0.78, 0.78, 0.81);
          table(side * 10, 17.5, 1.7, 4);
        } else salon(side * 10, 10, wine);
        for (const z of [-21, 21]) if (!hero || side > 0) planter(side * 28.5, z, 1.5);
        for (const z of [-8, 8]) planter(side * 5.5, z, 1.25);
      }
      break;
    case 'meeting':
      if (hero) {
        rug(-22.6, 0, 6.8, 13, wine);
        for (const end of signs) rug(-18.5, end * 14, 19, 15, wine);
        box(walnut, -28.35, 0, 4.3, 15, 0.72);
        box(jade, -30.43, 0, 0.28, 15, 2.97);
        for (let i = -7; i <= 7; i++) trim(-30.22, i, 0.15, 0.16, 2.94);
        screen(-30.04, 0, 7.8, .84, Math.PI / 2, 2.08);
        for (const side of signs) {
          box(ink, -29.6, side * 5.2, .9, 1.1, 2.2, .72);
          for (let i = 0; i < 3; i++) {
            box(walnut, -26.2 + i * .4, side * 6, .4, 2.6, .54 - .18 * i);
          }
          kiosk(4.7, side * 8, -Math.PI / 2);
        }
        box(walnut, -27.7, 2.1, .76, 1.16, 1.09, .72);
        trim(-27.7, 2.1, .93, 1.32, .08, 1.81);
        for (const x of [-22, -13]) for (const z of [-18, -10, 10, 18]) table(x, z, 2.92, 6);
        for (const side of signs) {
          boardroom(13, side * 13, true);
          boardroom(25, side * 13);
          box(stone, 19, side * 13, 0.24, 14, 1.72);
        }
        salon(25, 0, wine);
      } else {
        for (const side of signs) {
          for (const z of [-8, 8]) kiosk(side * 4.99, z, -side * Math.PI / 2);
          for (const z of [-15, 0, 15]) {
            boardroom(side * 25, z);
            if (z !== 0) boardroom(side * 12, z);
          }
          for (const z of [-7, 7]) {
            for (const x of [10, 18, 26]) box(stone, side * x, z, 5, .25, 1.95);
          }
          for (const z of [-15, 15]) box(walnut, side * 18.5, z, 0.2, 8, 1.95);
        }
      }
      for (const side of signs) {
        medallion(0, side * 16, 8.5);
        // Coffee service at the far end of the pre-function gallery.
        box(walnut, 19, side * 21.8, 8, 1.25, 1.05);
        box(stone, 19, side * 21.8, 8.18, 1.36, .11, 1.05);
        for (const x of [16.3, 17.4, 20.6, 21.7]) {
          disc(ink, x, side * 21.8, .68, .68, .94, 1.16);
          disc(bronze, x, side * 21.8, .71, .71, .09, 2.1);
        }
      }
      break;
    case 'amenity':
      // Quiet tea counter on the east wall, between treatments and the gym.
      box(walnut, 21.5, 0, 1.2, 6, 1);
      box(stone, 21.5, 0, 1.28, 6.12, .1, 1);
      for (const end of signs) {
        planter(21.5, end * 4, .98);
        for (let i = 0; i < 4; i++) disc(jade, 21.5, end * (.78 + i * .58), .35, .35, .28, 1.1);
      }
      // Dry wellness level. A quiet practice studio and recovery lounge
      // replace the suspended basin and hot tubs above meeting rooms.
      rug(-14, -11.7, 16, 10, sage);
      for (const x of [-20, -16, -12, -8]) {
        for (const z of [-14, -9.5]) {
          box(jade, x, z, 1.34, 2.8, .055, .09);
          cushion(linen, x, z - .99, 1.1, .47, .22, .145);
          box(bronze, x + .97, z, .36, .55, .31, .09);
        }
        contact(x, 12, 1.55, 3.85);
        box(walnut, x, 12, 1.55, 3.85, .32);
        cushion(linen, x, 12, 1.5, 3.8, .19, .32);
        cushion(jade, x, 13.3, 1.44, .95, .24, .51);
        readingLamp(x + .95, 11.4);
      }
      for (const side of signs) {
        medallion(0, side * 11.7, 6.4);
        for (const x of [-20, -7, 6, 20]) planter(x, side * 16.65);
        box(walnut, 4.41, side * 9, 1.18, 3.2, .93);
        trim(4.41, side * 9, 1.23, 3.25, .06, .93);
        for (let i = -2; i <= 2; i++) cushion(linen, 4.41, side * 9 + .58 * i, .93, .51, .24, .99);
      }
      rug(14, -12, 13, 10, sage);
      for (const x of [11, 17]) {
        contact(x, -12, 1.35, 3.6);
        cushion(jade, x, -11, 1.32, .76, .16, .74);
        cushion(linen, x, -13.2, 1.08, .68, .18, .74);
        readingLamp(x, -15.1);
      }
      box(walnut, 14, -12, 0.19, 10, 1.52);
      for (const x of [9.5, 13, 16.5, 20]) {
        contact(x, 11, 1.36, 3.65);
        box(ink, x, 11, 1.36, 3.65, 0.29);
        box(0x66716e, x, 11, 1.04, 3.18, 0.05, 0.29);
        for (const side of signs) trim(x + side * 0.56, 9.5, 0.13, 0.13, 1.35);
        screen(x, 9.5, 1.23, 1.35);
        for (const hand of signs) box(ink, x + hand * .56, 10.05, .13, 1.3, .12, 1.19);
      }
      for (const x of [11, 17]) {
        box(ink, x, 14.55, 3.47, .83, .61);
        for (let i = -2; i <= 2; i++) {
          trim(x + i * .61, 14.55, .12, .68, .1, .75);
          for (const end of signs) box(ink, x + i * .61, 14.55 + end * .31, .41, .23, .4, .61);
        }
      }
      break;
    case 'mechanical':
      for (const side of signs) {
        for (const z of [-11.5, 11.5]) {
          const x = side * 15;
          contact(x, z, 9, 6.5);
          box(ink, x, z, 9, 6.5, 0.24);
          for (const pipe of signs) {
            const outlet = z + pipe * 1.55;
            box(pipe > 0 ? 0x47859d : 0xb75433, side * 19.8, outlet, 1.94, .34, .34, .51);
            trim(side * 20.5 + pipe * .32, outlet, .44, .44, .54, .35);
          }
          box(ink, side * 10.35, z, .73, 2.42, 1.93);
          screen(side * 9.93, z, 1.46, .88, -side * Math.PI / 2);
          for (let i = -2; i <= 2; i++) glow(side * 9.94, z + i * .25, .12, .11, .1, .58);
          box(0x78908c, x, z, 8.6, 6.1, 1.52, 0.24);
          for (const offset of signs) {
            const cx = x + offset * 2.06;
            disc(ink, cx, z, 3.5, 3.5, 0.12, 1.76);
            for (let i = 0; i < 4; i++) box(sage, cx, z, 3.23, 0.32, 0.09, 1.88, i * Math.PI / 4);
            disc(bronze, cx, z, 0.83, 0.83, 0.12, 1.98);
          }
          for (let i = -4; i <= 4; i++) box(ink, x + i * 0.88, z + 3.07, 0.35, 0.15, 1.17, 0.45);
        }
        for (const x of [-1.6, 1.6]) {
          disc(ink, x, side * 12, 2.9, 2.9, 2.14);
          disc(bronze, x, side * 12, 3, 3, 0.2, 2.14);
          disc(sage, x, side * 12, 2.87, 2.87, 0.18, 2.34);
        }
        for (const offset of signs) trim(side * 20.5 + offset * 0.32, 0, 0.31, 31, 0.31, 0.4);
      }
      break;
    case 'rooftop':
      bottleWall(0, -14.37, 17);
      contact(0, -12, 12.3, 1.4);
      for (const x of [-5.5, 5.5]) terminal(x, -12, 1.26, Math.PI);
      for (const x of [-7.1, 7.1]) readingLamp(x, -12);
      for (let i = -4; i <= 4; i++) {
        disc(wine, i * 1.31, -10.44, 0.78, 0.78, 0.86);
        disc(linen, i * 1.31, -11.74, .25, .25, .24, 1.26);
      }
      for (const side of signs) {
        salon(side * 10, 10, jade, side < 0);
        // Sunset benches behind the viewing scopes, clear of the stair approaches.
        sofa(side * 14.5, 15.8, 1, sage, 5.6);
        for (const x of [13, 16]) table(side * x, 14.25, .96);
        table(side * 13.7, -11.5, 2.2, 5);
        // Brass viewing scopes with fork mounts and a hooded lens.
        const x = side * 4.35;
        disc(ink, x, 15.6, .92, .92, .2);
        disc(bronze, x, 15.6, .22, .22, 1.26, .2);
        box(ink, x, 15.6, .58, 1.16, .48, 1.46);
        trim(x, 16.17, .64, .14, .54, 1.43);
        for (const eye of signs) box(ink, x + eye * .15, 14.9, .17, .3, .2, 1.61);
        for (const z of [-11, -6, 9]) planter(side * 18, z, 1.42);
        for (const z of [-4.5, 6.5]) readingLamp(side * 18, z);
      }
      disc(ink, 10, 10, 2.6, 2.6, 0.91);
      disc(bronze, 10, 10, 2.21, 2.21, 0.13, 0.91);
      disc(ink, 10, 10, 2.01, 2.01, .06, 1.04);
      for (let i = 0; i < 15; i++) {
        const a = i * Math.PI * 2 / 15;
        const x = 10 + Math.sin(a) * .66, z = 10 + Math.cos(a) * .66;
        disc(i % 2 ? bronze : walnut, x, z, .32, .32, .18, 1.1);
        glow(x, z, .16, .16, .18 + .08 * (i % 4), 1.28, a);
      }
      draw('shadow', gold, 10, 10, 5.5, 5.5, .002, .092);
      medallion(0, 10, 6.7);
      break;
  }
}
