import { roomPlan } from '../data/room-plan';
import { ARCHETYPE_INFO } from '../data/archetype-info';
import type { FloorSpec } from '../data/tower-manifest';
import { CORE_WIDTH, footprint, GREASE, GUEST_BAYS, RISER, SERVICE, STAIRS, SWIM } from './footprint';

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

  // Upholstered arc, open toward the centre of the floor.
  function crescent(x: number, z: number, back: number, fabric: number, radius: number) {
    const segment = radius * .37;
    for (let i = -3; i <= 3; i++) {
      const a = i * .37;
      const dx = Math.sin(a), dz = Math.cos(a) * back;
      const angle = a * back;
      box(walnut, x + dx * radius, z + dz * radius, segment, 1.12, .33, .09, angle);
      cushion(fabric, x + dx * radius, z + dz * radius, segment, 1.02, .24, .42, angle);
      box(fabric, x + dx * (radius + .51), z + dz * (radius + .51), segment + .2, .16, .94, .36, angle);
      trim(x + dx * (radius + .51), z + dz * (radius + .51), segment + .2, .17, .05, 1.3, angle);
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

  function pairedBeds(x: number, side: number, fabric: number, queen: boolean) {
    const width = queen ? 1.54 : 1.03;
    for (const row of signs) {
      const z = side * (12.87 + row * 1.18);
      box(walnut, x, z, 2.12, width, .36);
      cushion(linen, x, z, 2.1, width, .31, .36);
      box(fabric, x - .62, z, .7, width, .08, .67);
      for (const offset of queen ? [-.37, .37] : [0]) {
        cushion(stone, x + .67, z + offset, .52, .69, .16, .67);
      }
    }
    box(walnut, x + 1.16, side * 12.87, .18, 4.32, 1.36);
    trim(x + 1.16, side * 12.87, .2, 4.34, .06, 1.36);
    box(bronze, x + .75, side * 12.87, .61, .58, .62);
    glow(x + .75, side * 12.87, .35, .34, .46, .62);
  }

  function sharedWall(x: number, side: number, hall: number, depth: number, linked: boolean) {
    if (!linked) {
      box(stone, x, side * (hall + depth / 2), .16, depth, 1.74);
      return;
    }
    // Cut through the actual partition beyond the foot of the nightstand.
    // Two leaves are shown open into opposite rooms at the window jamb.
    const start = 15.2, end = 16.38;
    box(stone, x, side * (hall + start) / 2, .16, start - hall, 1.74);
    box(stone, x, side * (end + d / 2) / 2, .16, d / 2 - end, 1.74);
    for (const jamb of [start, end]) trim(x, side * jamb, .22, .08, 1.74);
    trim(x, side * (start + end) / 2, .24, end - start, .04, .065);
    for (const hand of signs) {
      box(jade, x + hand * .56, side * end, 1.08, .1, 1.45);
      trim(x + hand * .56, side * end, 1.08, .12, .06, 1.45);
      trim(x + hand * .96, side * (end - .09), .17, .1, .07, .88);
    }
  }

  function guestRooms(count: number) {
    const plan = roomPlan(floor);
    const bay = w / GUEST_BAYS;
    const hall = half + 3.5;
    const depth = d / 2 - hall;
    for (const side of signs) {
      let left = -count * bay / 2;
      rug(0, side * 5.2, count * bay - 0.5, 2.08, accent);
      for (let i = 0; i < count; i++) {
        const double = plan.twoBeds.includes(i);
        const pitch = bay + (floor.band === 'guestHigh' ? (double ? .5 : -.5) : 0);
        const x = left + pitch / 2;
        left += pitch;
        const z = side * (hall + depth / 2);
        const featured = hero === 'standardRoom' && i === count - 2 && side === 1;
        const fabric = featured ? wine : (i + level) % 2 ? jade : (accent === jade ? 0x426179 : accent);
        contact(x, side * hall, pitch - .4, .18);
        // The two kings over the cookline put their wet rooms and linen
        // storage over the hood. Keep a full-length path on the entry side.
        const buffered = level === 26 && side < 0 && Math.abs(x) < 5;
        const sleeping = buffered ? 9.65 : 12.7;

        contact(x + .74, side * (buffered ? 12.2 : 10.08), 2.72, .15);
        if (!buffered) contact(x - 1.7, side * 13.8, .7, 2.6);
        box(featured ? bronze : 0xb3896d, x, z, pitch - 0.2, depth - 0.3, 0.045, 0.018);
        // Entry closet, with enough clearance to walk past the bathroom.
        box(walnut, x - pitch / 2 + .345, side * (buffered ? 13.8 : 8.78), .52, 2.19, 1.49);
        trim(x - pitch / 2 + .625, side * (buffered ? 13.8 : 8.78), .07, .07, .76, .44);
        portal(x - pitch / 2 + .55, side * hall, side);
        box(walnut, x + 0.55, side * hall, pitch - 1.1, 0.18, 1.48);
        trim(x + 0.55, side * hall, pitch - 1.1, 0.19, 0.055, 1.48);
        if (i > 0 || count < GUEST_BAYS) sharedWall(x - pitch / 2, side, hall, depth, plan.links.includes(i));
        if (i === count - 1 && count < GUEST_BAYS) box(stone, x + pitch / 2, z, 0.16, depth, 1.74);
        box(fabric, x + .44, side * sleeping, 3.12, double ? 4.56 : 3.44, .02, .063);
        if (double) pairedBeds(x + .8, side, fabric, plan.type === 'double queen');
        else bed(x + .8, side * sleeping, 1, fabric);
        if (buffered) {
          // Wall-mount the display and move the writing desk to the window.
          screen(x - 2.48, -9.65, 1.68, .93, Math.PI / 2);
          box(walnut, x, -17, 2.6, .78, .8);
          disc(jade, x, -16.18, .65, .65, .53);
        } else {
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
        }
        // Gathered drapery at the edges of the window bay.
        for (const edge of signs) {
          for (let j = 0; j < 3; j++) {
            box(j % 2 ? 0xb28c62 : stone, x + edge * (pitch / 2 - .6 + j * .18), side * 17.59, .18, .31, 1.56, .06);
          }
        }
        if (buffered) {
          box(0x85ada7, x + .74, -13.8, 3.1, 3.1, .02, .063);
          for (const end of signs) box(stone, x + .74, -13.8 + end * 1.6, 3.1, .15, 1.44);
          box(walnut, x + .74, -12.67, 1.96, .72, .9);
          disc(linen, x + .74, -12.67, .72, .5, .12, .9);
          box(linen, x + 1.67, -14.19, 1.05, 1.98, .55);
          box(sage, x + 1.67, -14.19, .82, 1.71, .04, .55);
          disc(linen, x, -14.87, .63, .81, .51);
          continue;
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
    const long = hero === 'ballroom';
    const round = !long && (z === 0 ? x > 0 : x * z < 0);
    const width = long ? 8 : 5.3;
    const depth = long ? 3 : width;
    rug(x, z, long ? 10.7 : 9.6, long ? 8.2 : 9.6, round ? wine : jade);
    contact(x, z, width, depth);
    if (round) {
      disc(walnut, x, z, width, width, .82);
      disc(gold, x, z, 3.25, 3.25, .035, .82);
      disc(ink, x, z, 3.1, 3.1, .04, .855);
    } else {
      if (!hasTable) box(walnut, x, z, width, depth, .82);
      trim(x, z, width - 1, .2, .03, .82);
    }
    disc(ink, x, z, .49, .49, .11, .9);
    const angle = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    const end = x + Math.sign(x) * (long ? 5 : 4.7);
    box(ink, end, z, .22, 4.4, 2.62);
    screen(end - Math.sign(x) * .17, z, 3.55, .44, angle);
    disc(gold, end, z, .32, .32, .17, 2.62);
    for (let i = 0; i < 12; i++) {
      const a = round ? i * Math.PI / 6 : long ? Math.floor(i / 6) * Math.PI : Math.floor(i / 3) * Math.PI / 2;
      const offset = round ? 0 : long ? (i % 6 - 2.5) * 1.29 : (i % 3 - 1) * 1.58;
      const dx = Math.sin(a), dz = Math.cos(a);
      const px = x + offset * dz + dx * depth / 2;
      const pz = z - offset * dx + dz * depth / 2;
      box(ink, px + .62 * dx, pz + .62 * dz, .76, .75, .52, 0, a);
      box(ink, px + .94 * dx, pz + .94 * dz, .76, .16, .58, .52, a);
      box(ink, px - .42 * dx, pz - .42 * dz, .6, .43, .03, .82, a);
      box(0x98ced0, px - .42 * dx, pz - .42 * dz, .49, .32, .02, .85, a);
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

    // Bronze-framed glazing. Open leaves sit perpendicular to the fixed
    // panes, so neither the guest axis nor the cross-aisle is obstructed.
    function glazing(x: number, z: number, width: number, leaf = false, vertical = leaf) {
      const a = vertical ? Math.PI / 2 : 0;
      draw('glass', 0, x, z, width, 0, 2.38, .1, a);
      for (const y of [.1, 1, 2.48]) trim(x, z, width, .09, .075, y, a);
      for (const end of signs) {
        trim(x + end * Math.cos(a) * width / 2, z + end * Math.sin(a) * width / 2, .09, .09, 2.48);
      }
      if (leaf) trim(x, z + width * .31, .18, .09, .76, .79);
    }

    piano(17.2, 0);
    medallion(0, 8, 3.38);
    for (const side of signs) {
      glazing(side * 3.66, 6.32, 3.68);
      glazing(side * 1.82, 7.1, 1.56, true);
      terminal(side * 3.55, 8.2, 1.26, Math.PI);
      for (let i = -4; i <= 4; i++) trim(side * 3.55 + i * .29, 7.61, .08, .08, 1.01);
      readingLamp(side * 5.66, 8.2);
      supper(side * 8.44, 7.83);
      readingLamp(side * 1.9, 14.3);
    }
    // Two wings share the window promenade. Leave the turning space at
    // the west stair open and put the linen stations against the facade.
    for (const side of signs) {
      rug(side * 11.2, 14.35, 21.3, 6.1, jade);
      for (const x of [4, 11, 18]) supper(side * x, 14, true);
      for (const x of [7.5, 14.5]) readingLamp(side * x, 15.2);
      for (const x of [13.35, 19.55]) {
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
    contact(-16, -13.76, 6.8, 1.08);
    // Glazed electric show kitchen. Keep the service openings clear at
    // both ends of the pass. Low-speed supply panels sit off the hood axis.
    for (const side of signs) {
      const x = side * 3;
      draw('glass', 0, x, -10.69, 6, 0, 1.73, 1.27);
      trim(x, -10.69, 6, .09, .08, 3);
      for (const dx of [-2.96, 0, 2.96]) trim(x + dx, -10.69, .07, .09, 1.73, 1.27);
      const supply = side * 7.14;
      box(sage, supply, -13.2, .92, 4, .14, 3.28);
      for (let i = -2; i <= 2; i++) box(ink, supply + i * .15, -13.2, .06, 3.66, .04, 3.42);
      // Transfer grille below the glass, drawing toward the kitchen.
      for (let i = 0; i < 4; i++) box(ink, x, -10.75, 4.8, .07, .05, 1.34 + i * .09);
    }
    // High-level grease duct with underside access at each change of direction.
    const { x: chase, z: turn } = GREASE;
    box(copper, chase / 2, -14, -chase - .84, .84, .7, 4.16);
    box(copper, chase, (turn - 14) / 2, .84, 14 + turn - .84, .7, 4.16);
    for (const [x, z] of [[0, -14], [chase, -14], [chase, turn]] as const) {
      box(copper, x, z, .84, .84, .7, 4.16);
      trim(x, z, .66, .66, .04, 4.12);
    }
    // Stainless prep and refrigeration at the back. Keep a working
    // aisle behind the island and a separate return to the east scullery.
    rug(0, -13.4, 15.6, 7.8, ink);
    const steel = 0xb2c3c6;
    for (const side of signs) {
      const x = side * 5.96;
      box(steel, x, -16.35, 2.62, 1.18, 2.26);
      for (const door of signs) {
        box(ink, x + door * .645, -15.74, 1.25, .05, 1.8, .13);
        trim(x + door * .18, -15.67, .07, .09, .83, .71);
      }
      for (let i = -3; i <= 3; i++) box(ink, x + i * .32, -15.74, .18, .05, .16, 2);
      box(copper, side * 3.55, -14, .4, 1.5, 2.8);
      box(steel, side * 2.18, -16.96, 4.32, 1.04, .94);
      box(ink, side * 2.18, -16.96, 1.19, .68, .04, .94);
      trim(side * 2.18, -17.36, .1, .1, .44, .94);
    }
    // Warewasher, water drops, drain grate and grease interceptor access.
    box(steel, 8.93, -15.1, 1, 1.52, 1.02, 1.12);
    box(ink, 8.41, -15.1, .05, 1.19, .7, 1.22);
    for (const side of signs) {
      box(side > 0 ? 0x477ea5 : 0xb45442, 9.65, -12 + side * .16, .12, .12, 2.18);
    }
    box(steel, 7.71, -13.62, .85, .95, .025, .09);
    for (let i = -3; i <= 3; i++) box(ink, 7.71, -13.62 + i * .11, .69, .05, .015, .115);
    box(steel, 8.33, -11.99, .08, 1.2, .69, .15);
    trim(8.27, -11.99, .05, .46, .08, .57);
    // Electric griddle, induction zones, oven doors and power pedestal.
    box(steel, 0, -14, 6.6, 2.2, 1.02);
    box(ink, 0, -14, 6.4, 2, .08, 1.02);
    box(steel, 0, -14, 2.48, 1.9, .05, 1.1);
    for (const side of signs) {
      for (const row of signs) disc(steel, side * 2.22, -14 + row * .48, .75, .75, .035, 1.1);
      box(ink, side * 1.64, -12.87, 2.83, .06, .6, .17);
      trim(side * 1.64, -12.79, 2.32, .1, .07, .71);
    }
    box(ink, -3.55, -14, .48, .69, .78, 1.1);
    box(steel, -3.55, -13.62, .38, .08, .65, 1.16);
    for (let i = 0; i < 4; i++) {
      box(copper, 0, -14, 7.6 - i, 3.1 - i * 0.4, 0.34, 2.8 + i * 0.34);
      trim(0, -14, 7.7 - i, 3.2 - i * 0.4, 0.07, 2.8 + i * 0.34);
    }
    // Heat lamps over the pass, carried by a brass gantry.
    for (const side of signs) trim(side * 4.91, -10.33, .12, .12, 1.07, 1.26);
    trim(0, -10.33, 9.96, .14, .12, 2.3);
    for (let i = -3; i <= 3; i++) {
      disc(copper, i * 1.42, -10.33, .52, .52, .29, 2.04);
      glow(i * 1.42, -10.33, .34, .34, .09, 1.95);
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
        box(bronze, x, -15.8, 0.13, 0.13, 0.2, y + 0.52);
      }
    }
    box(walnut, -16, -13.76, 6.6, .94, 1);
    box(stone, -16, -13.76, 6.8, 1.08, .12, 1);
    for (const x of [-19, -13.5]) {
      table(x, -10.35, 1.46, 3);
    }

    // Two six-tops share a private room with a central glazed entrance.
    rug(16.25, -12.65, 12, 9.7, mahogany);
    for (const x of [13.32, 19.18]) {
      disc(bronze, x, -13, .94, .94, .74);
      disc(gold, x, -13, 3.04, 3.04, .1, .74);
      disc(mahogany, x, -13, 2.96, 2.96, .05, .84);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        setting(x + Math.sin(a), -13 + Math.cos(a), a, true);
      }
      candle(x, -13);
    }
    for (const side of signs) {
      glazing(16.25 + side * 3.72, -7.88, 4.48);
      glazing(16.25 + side * 1.48, -8.55, 1.34, true);
      planter(16.25 + side * 5.02, -16, 1.08);
      trim(side * 10, -13, .29, 8.1, .08, 2.5);
    }
    glazing(10, -8.44, 1.12, false, true);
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

  // Cut face of the dedicated enclosure and a corridor-side cleanout.
  if (level >= 25) {
    const { x, z, w, d } = GREASE;
    box(stone, x, z, w, d, 2.25);
    box(bronze, x, z, .94, 1.22, .08, 2.25);
    box(ink, x, z, .76, 1.04, .02, 2.33);
    box(ink, x, z - d / 2, .84, .08, 1.18, .51);
    trim(x + .29, z - d / 2 - .06, .08, .08, .32, .89);
    if (level === 25) box(bronze, x, z, .84, .84, 1.81, 2.35);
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

  function firePit(centre: number) {
    disc(ink, centre, 10, 2.6, 2.6, 0.91);
    disc(bronze, centre, 10, 2.21, 2.21, 0.13, 0.91);
    disc(ink, centre, 10, 2.01, 2.01, .06, 1.04);
    for (let i = 0; i < 15; i++) {
      const a = i * Math.PI * 2 / 15;
      const x = centre + Math.sin(a) * .66, z = 10 + Math.cos(a) * .66;
      disc(i % 2 ? bronze : walnut, x, z, .32, .32, .18, 1.1);
      glow(x, z, .16, .16, .18 + .08 * (i % 4), 1.28, a);
    }
    draw('shadow', gold, centre, 10, 5.5, 5.5, .002, .092);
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
          // Show one sofa per row in its folded state, the others made up.
          if (i === 1) table(x + 3.1, side * 12.95, 1.05);
          else {
            box(walnut, x + 3.1, side * 12.9, 2.1, 2.12, .39);
            cushion(linen, x + 3.1, side * 12.9, 2.05, 2.1, .22, .39);
            box(jade, x + 3.1, side * 12.23, 2.06, .7, .07, .61);
            for (const hand of signs) cushion(stone, x + 3.1 + hand * .49, side * 13.55, .87, .46, .17, .61);
          }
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
        sofa(-17.1, 22.25, 1, jade, 3.2);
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
        bottleWall(12, 6.62, 18);
        for (const x of [14.9, 17.8]) table(x, 13.8, 1.31, 3);
        terminal(-10, -10, 1.26);
      }
      for (const side of signs) {
        medallion(0, side * 11.3, 9);
        kiosk(side * 5.3, hero ? 17.9 : -6.4, -side * .35);
        if (!hero) {
          // Mezzanine reading bays beyond the cafe tables.
          for (const end of signs) {
            const x = side * 11, z = end * 19.2;
            rug(x, z, 9.4, 8.4, end > 0 ? wine : jade);
            crescent(x, z, end, end > 0 ? jade : wine, 3);
            table(x, z, 1.9);
            sofa(x, z - end * 2.3, -end, stone, 3.45);
            readingLamp(x + 3.7, z);
            planter(x - 3.65, z, 1.1);
          }
        }
        if (hero) contact(side < 0 ? -10 : 12, 8.5, side < 0 ? 7.3 : 11.3, 1.4);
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
            if (z === 0) {
              salon(side * 25, z, jade);
              continue;
            }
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
          const span = side < 0 ? 5 : 8;
          const centre = side < 0 ? -10 : 12;
          for (let i = -span; i <= span; i++) {
            trim(centre + i * 0.6, 9.1, 0.16, 0.1, 1.03);
            glow(centre + i * 0.6, 6.21, 0.13, 0.13, 1.8 - Math.abs(i) * 0.17, 0.58);
          }
          if (side > 0) for (let i = -4; i <= 4; i++) disc(wine, 12 + i * 1.21, 9.98, 0.78, 0.78, 0.81);
          table(side > 0 ? 10 : -8, 17.5, 1.7, 4);
        } else salon(side * 10, 10, wine);
        for (const z of [-21, 21]) if (!hero || side > 0) planter(side * 28.5, z, 1.5);
        for (const z of [-8, 8]) planter(side * 5.5, z, 1.25);
      }
      break;
    case 'meeting':
      if (hero) {
        rug(-22.6, 0, 7.1, 13, wine);
        for (const end of signs) rug(-17.5, end * 15, 23.4, 17, wine);
        box(walnut, -28.35, 0, 4.3, 18, 0.72);
        box(jade, -30.43, 0, 0.28, 18, 2.97);
        for (let i = -8; i <= 8; i++) trim(-30.22, i, 0.15, 0.16, 2.94);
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
        for (const x of [-25, -17.5, -10]) for (const z of [-19.4, -11.8, 11.8, 19.4]) table(x, z, 2.92, 6);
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
        if (side < 0) medallion(0, side * 11.7, 6.4);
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
      // Extend the gym into the former central medallion bay with a
      // resilient training floor, padded benches and a cable station.
      rug(-.25, 12.1, 8.8, 10.3, ink);
      for (const x of [-2.5, 1.6]) {
        for (const z of [9, 11.6]) box(bronze, x, z, .76, .24, .55);
        cushion(sage, x, 10.3, .97, 3.21, .21, .55);
        box(ink, x, 15.8, 1.26, .93, 2.48);
        for (let i = 0; i < 9; i++) box(sage, x, 15.31, 1, .16, .11, .15 + i * .145);
        trim(x, 14.9, .09, 1.74, .09, 2.49);
        trim(x, 14.08, 1.36, .1, .11, 2.42);
      }
      trim(-.45, 15.8, 5.3, .3, .18, 2.48);
      for (const x of [9, 11.85, 14.7, 17.55, 20.4]) {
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
      // A shallow fan-shaped bar with illuminated, splayed end counters.
      bottleWall(0, -14.77, 25);
      contact(0, -12, 15.3, 1.4);
      for (let i = -5; i <= 5; i++) {
        disc(wine, i * 1.28, -10.49, .78, .78, .86);
        disc(linen, i * 1.28, -11.74, .25, .25, .24, 1.26);
      }
      for (const side of signs) {
        terminal(side * 6.95, -12, 1.26, Math.PI);
        const angle = -side * Math.PI / 5;
        const dx = Math.cos(angle) * side, dz = Math.abs(Math.sin(angle));
        const cx = side * 7.5 + dx * 2.5, cz = -12 + dz * 2.5;
        box(jade, cx, cz, 5, 1.15, 1.05, 0, angle);
        trim(cx, cz, 5.07, 1.31, .09, 1.05, angle);
        box(stone, cx, cz, 5.16, 1.4, .12, 1.14, angle);
        disc(stone, side * 7.5, -12, 1.4, 1.4, .12, 1.14);
        for (const t of [1.45, 2.8, 4.15]) {
          const sx = side * 7.5 + dx * t, sz = -12 + dz * t;
          disc(wine, sx - side * dz * 1.48, sz + Math.abs(dx) * 1.48, .79, .79, .86);
          disc(linen, sx, sz, .24, .24, .21, 1.26);
        }

        // Conversation groups leave the middle open for the viewing scopes.
        const centre = side * 10;
        rug(centre, 10, 9.25, 8.6, side > 0 ? jade : wine);
        if (side < 0) crescent(centre, 10, 1, jade, 3.05);
        else {
          sofa(centre, 13, 1, stone, 6);
          box(walnut, 13.6, 10.8, 1.2, 5.58, .36);
          cushion(stone, 14.08, 10.8, .24, 5.57, .89, .36);
          for (const z of [8.8, 10.14, 11.48, 12.82]) cushion(stone, 13.48, z, .93, 1.29, .28, .36);
        }
        sofa(centre, 7.05, -1, sage, 4.4);
        firePit(centre);
        // Perimeter rail seats face the view.
        box(walnut, side * 11.75, 16.22, 10, .64, 1.05);
        trim(side * 11.75, 16.22, 10.05, .68, .07, 1.05);
        for (const seat of [7.7, 9.3, 10.9, 12.5, 14.1, 15.7]) {
          disc(bronze, side * seat, 15.27, .36, .36, .62);
          disc(jade, side * seat, 15.27, .81, .81, .19, .62);
        }
        crescent(side * 14.9, -11.36, -1, wine, 2.72);
        table(side * 14.9, -11.36, 1.68);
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
      medallion(0, 10, 6.7);
      break;
  }
}
