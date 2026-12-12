import { ARCHETYPE_INFO } from '../data/archetype-info';
import type { FloorSpec } from '../data/tower-manifest';
import { CORE_WIDTH, footprint, GUEST_BAYS } from './footprint';

type Shape = 'box' | 'round' | 'leaf' | 'gold' | 'glow' | 'shadow' | 'water';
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
  const disc = draw.bind(null, 'round');
  const trim = draw.bind(null, 'gold', gold);
  const glow = draw.bind(null, 'glow', gold);
  const accent = [jade, 0x31536a, wine][level % 3]!;
  const half = CORE_WIDTH / 2;
  const roof = archetype === 'rooftop';
  const mechanical = archetype === 'mechanical';

  function shadow(x: number, z: number, width: number, depth: number, y = 0.086) {
    draw('shadow', 0, x, z, width, depth, 0.002, y);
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
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      draw('leaf', i % 2 ? 0x507f57 : 0x275a47, x + Math.cos(a) * size * 0.29,
        z + Math.sin(a) * size * 0.29, size * 0.88, size * 0.65, size * (i % 2 ? 1.35 : 1), size * 0.65, -a);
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
    shadow(x, z, width * 1.5, 2.3);
    box(walnut, x, z, width, 1.26, 0.28, 0.09);
    box(color, x, z + 0.53 * back, width, 0.29, 0.85, 0.37);
    for (const side of signs) {
      box(color, x + side * (width / 2 - 0.14), z, 0.28, 1.26, 0.55, 0.37);
      box(color, x + side * (width - 0.62) / 4, z - 0.1 * back, (width - 0.68) / 2, 0.94, 0.28, 0.37);
      box(stone, x + side * (width / 2 - 0.58), z + 0.19 * back, 0.41, 0.33, 0.38, 0.65, side * 0.28);
    }
  }

  function table(x: number, z: number, diameter = 1.55, chairs = 0) {
    shadow(x, z, diameter * 1.7, diameter * 1.7);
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

  // Large limestone tiles indoors, narrower timber boards on the terrace.
  const nx = Math.round(w / 3);
  const nz = Math.round(d / (roof ? 0.65 : 3));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const tile = (i + j) % 2 ? 0xe6d7bf : 0xf2e5cf;
    const timber = [0xb58160, 0xa87959, 0xc6926a][(i * 7 + j * 5) % 3]!;
    box(mechanical ? 0x9aa6a1 : roof ? timber : tile, ((i + 0.5) / nx - 0.5) * w,
      ((j + 0.5) / nz - 0.5) * d, w / nx - 0.04, d / nz - 0.04, 0.018);
  }
  for (const side of signs) {
    const x = side * (w / 2 - 0.12);
    const z = side * (d / 2 - 0.12);
    box(ink, x, 0, 0.24, d, 0.55);
    box(ink, 0, z, w - 0.48, 0.24, 0.55);
    trim(x, 0, 0.25, d, 0.09, 0.55);
    trim(0, z, w - 0.5, 0.25, 0.09, 0.55);
    for (let i = 0; i <= nx; i++) {
      const px = (i / nx - 0.5) * (w - 0.5);
      box(walnut, px, z, 0.34, 0.38, 1.25);
      glow(px, z, 0.32, 0.36, 0.28, 1.25);
      trim(px, z, 0.38, 0.4, 0.08, 1.53);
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
    for (let i = -5; i <= 5; i++) box(stone, side * (half + 0.06), i * 0.62, 0.13, 0.28, 2.3);
  }
  box(walnut, 0, 0, 6.7, 6.7, 0.1, 2.47);
  box(ink, 0, 0, 6.3, 6.3, 0.08, 2.57);
  trim(0, 0, 3.9, 3.9, 0.04, 2.65, Math.PI / 4);
  box(jade, 0, 0, 3.45, 3.45, 0.04, 2.69, Math.PI / 4);
  for (let i = -2; i <= 2; i++) trim(i * 0.47, 0, 0.22, 3.3 - Math.abs(i) * 0.76, 0.04, 2.73);

  function bed(x: number, z: number, head: number, color: number) {
    shadow(x, z, 3.28, 3.2);
    box(walnut, x, z, 2.24, 2.04, 0.36);
    box(linen, x, z, 2.18, 1.98, 0.36, 0.36);
    box(color, x - head * 0.59, z, 0.74, 2.02, 0.08, 0.72);
    box(walnut, x + head * 1.16, z, 0.17, 2.84, 1.38);
    trim(x + head * 1.16, z, 0.18, 2.87, 0.07, 1.38);
    for (const side of signs) {
      box(stone, x + head * 0.71, z + side * 0.46, 0.48, 0.81, 0.18, 0.72);
      box(bronze, x + head * 0.83, z + side * 1.3, 0.5, 0.5, 0.58);
      glow(x + head * 0.83, z + side * 1.3, 0.34, 0.34, 0.39, 0.58);
    }
  }

  function guestRooms(count: number) {
    const pitch = w / GUEST_BAYS;
    const hall = half + 2;
    const depth = d / 2 - hall;
    for (const side of signs) {
      rug(0, side * 4.56, count * pitch - 0.5, 1.48, accent);
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5 - count / 2) * pitch;
        const z = side * (hall + depth / 2);
        const featured = hero === 'standardRoom' && i === count - 2 && side === 1;
        const fabric = featured ? wine : (i + level) % 2 ? jade : accent;
        box(featured ? bronze : 0xb3896d, x, z, pitch - 0.2, depth - 0.3, 0.045, 0.018);
        box(walnut, x + 0.55, side * hall, pitch - 1.1, 0.18, 1.48);
        trim(x + 0.55, side * hall, pitch - 1.1, 0.19, 0.055, 1.48);
        if (i > 0 || count < GUEST_BAYS) box(stone, x - pitch / 2, z, 0.16, depth, 1.74);
        if (i === count - 1 && count < GUEST_BAYS) box(stone, x + pitch / 2, z, 0.16, depth, 1.74);
        box(fabric, x + 0.44, side * 11.2, 3.12, 3.44, 0.02, 0.063);
        bed(x + 0.8, side * 11.2, 1, fabric);
        box(walnut, x - 1.7, side * 12.3, 0.7, 2.6, 0.8);
        disc(jade, x - 0.93, side * 12.42, 0.66, 0.66, 0.56);
        box(0x85ada7, x + 0.74, side * 7.1, 2.65, 2.86, 0.02, 0.063);
        if (!featured) {
          box(ink, x + 0.74, side * 8.58, 2.72, 0.15, 1.26);
          box(stone, x - 0.62, side * 6.61, 0.14, 2.1, 1.26);
          box(linen, x + 1.29, side * 7, 1.1, 2, 0.55);
          box(sage, x + 1.29, side * 7, 0.81, 1.7, 0.04, 0.55);
          box(walnut, x + 0.06, side * 6.11, 0.91, 0.72, 0.87);
        }
      }
    }
  }

  function boardroom(x: number, z: number, hasTable = false) {
    rug(x, z, 8.3, 6.3, jade);
    if (!hasTable) box(walnut, x, z, 6, 2, 0.82);
    trim(x, z, 5.64, 0.2, 0.03, 0.82);
    for (const side of signs) for (let i = -2; i <= 2; i++) {
      const px = x + i * 1.13;
      box(ink, px, z + 1.6 * side, 0.76, 0.75, 0.52);
      box(ink, px, z + 1.92 * side, 0.76, 0.16, 0.58, 0.52);
      box(linen, px, z + 0.6 * side, 0.5, 0.38, 0.03, 0.82);
    }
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

    rug(0, 11.3, 34.6, 5.9, jade);
    for (let i = -2; i <= 2; i++) supper(i * 6.7, 11, true);
    for (const side of signs) {
      for (const x of [3.35, 10.05]) readingLamp(side * x, 11.8);
      rug(side * 13.9, 1.1, 6.4, 14.1, mahogany);
      for (const z of [-3.4, 1.1, 5.6]) supper(side * 13.9, z);
      for (const z of [-1.2, 3.4]) planter(side * 16.2, z);
      rug(side * 7.1, 0, 4.7, 8.4, jade);
      for (const z of [-2, 2]) supper(side * 7.1, z);
      planter(side * 7.8, 6, 1.4);
      planter(side * 16.6, 12, 1.25);
    }
    medallion(0, 6, 3.7);
    sofa(4.9, 6.4, 1, velvet);

    // Open kitchen, glowing coal bed, stepped extraction hood and chef's rail.
    rug(0, -10.4, 15.6, 7.8, ink);
    box(walnut, 0, -13.2, 14, 1.6, 1);
    box(stone, 0, -13.2, 14.2, 1.7, 0.12, 1);
    for (const side of signs) {
      box(ink, side * 5.2, -13.2, 2.4, 1, 0.04, 1.12);
      box(copper, side * 3.4, -11.4, 0.4, 1.5, 2.8);
    }
    box(ink, 0, -11, 6.6, 2.2, 1.1);
    glow(0, -10.9, 6.3, 1.8, 0.12, 1.1);
    for (let i = -12; i <= 12; i++) box(ink, i * 0.25, -10.9, 0.11, 1.85, 0.1, 1.22);
    for (let i = 0; i < 4; i++) {
      box(copper, 0, -11.4, 7.6 - i, 2.6 - i * 0.4, 0.34, 2.8 + i * 0.34);
      trim(0, -11.4, 7.7 - i, 2.7 - i * 0.4, 0.07, 2.8 + i * 0.34);
    }
    for (let i = -3; i <= 3; i++) {
      disc(bronze, i * 1.6, -5.85, 0.38, 0.38, 0.69);
      disc(velvet, i * 1.6, -5.85, 0.81, 0.81, 0.19, 0.69);
      disc(linen, i * 1.6, -6.7, 0.5, 0.5, 0.05, 1.26);
    }

    // Wine library with backlit shelves and tasting island.
    rug(-12.8, -10.1, 8.6, 8, jade);
    box(mahogany, -12.8, -13.4, 8, 0.7, 3.1);
    for (let row = 0; row < 3; row++) {
      const y = 0.4 + row * 0.86;
      trim(-12.8, -12.94, 8, 0.64, 0.1, y);
      glow(-12.8, -13, 7.9, 0.08, 0.65, y + 0.1);
      for (let i = -6; i <= 6; i++) {
        const x = -12.8 + i * 0.57;
        box(i % 3 ? jade : mahogany, x, -12.8, 0.29, 0.24, 0.42, y + 0.1);
        trim(x, -12.8, 0.13, 0.13, 0.2, y + 0.52);
      }
    }
    box(walnut, -12.8, -9.4, 5.2, 1.6, 1);
    box(stone, -12.8, -9.4, 5.4, 1.8, 0.12, 1);
    for (let i = -2; i <= 2; i++) disc(velvet, -12.8 + i, -8, 0.78, 0.78, 0.76);

    rug(12.8, -10.1, 8.6, 8, mahogany);
    box(walnut, 12.8, -10, 6, 2.3, 0.75);
    trim(12.8, -10, 6.2, 2.5, 0.08, 0.75);
    box(jade, 12.8, -10, 6.1, 2.4, 0.06, 0.83);
    for (const side of signs) {
      for (const x of [10.7, 12.1, 13.5, 14.9]) setting(x, -10 + side * 0.8, side > 0 ? 0 : Math.PI, true);
      candle(12.8 + side * 1.5, -10);
      for (let i = 0; i < 7; i++) trim(side * 8, -6.3 - i * 1.2, 0.32, 0.16, 2.6);
    }
    // Slatted privacy screen, leaving the west end open for service.
    box(mahogany, 14.5, -6.35, 5.8, 0.26, 0.72);
    for (let i = 0; i < 13; i++) trim(11.8 + i * 0.45, -6.35, 0.11, 0.24, 1.43, 0.72);
    box(walnut, 14.5, -6.35, 5.8, 0.3, 0.1, 2.15);
    for (const x of [9.5, 16]) planter(x, -13, 1.1);
  }

  if (hero === 'steakhouse') return steakhouse();
  switch (archetype) {
    case 'standardGuest':
      guestRooms(GUEST_BAYS);
      for (const side of signs) {
        salon(side * 10.2, 0, accent);
        planter(side * 16, 0, 1.3);
      }
      break;
    case 'club':
      guestRooms(ARCHETYPE_INFO.club.rooms / 2);
      for (const side of signs) {
        salon(side * 9, 0, wine);
        for (const z of [-10, -5, 5, 10]) table(side * 15.55, z, 1.65, 4);
        for (let i = -3; i <= 3; i++) {
          box(walnut, side * 17.24, i * 1.09, 0.73, 1.02, 1.88);
          trim(side * 17.24, i * 1.09, 0.81, 1.06, 0.1, 1.88);
        }
        planter(side * 14.9, 0);
      }
      break;
    case 'suite': {
      const count = ARCHETYPE_INFO.suite.rooms / 2;
      const pitch = (w - 3.2) / count;
      for (const side of signs) {
        rug(0, side * 4.48, w - 4, 1.36, jade);
        for (let i = 0; i < count; i++) {
          const x = (i - 1) * pitch;
          const z = side * 8.95;
          rug(x, z, pitch - 0.3, 7.4, accent);
          box(stone, x - pitch / 2, z, 0.19, 7.5, 1.84);
          if (i === count - 1) box(stone, x + pitch / 2, z, 0.19, 7.5, 1.84);
          box(walnut, x - 0.68, side * 5.21, pitch - 1.42, 0.19, 1.64);
          box(stone, x, side * 10.18, 0.18, 4.6, 1.55);
          bed(x - 2.82, side * 10.55, -1, jade);
          sofa(x + 2.35, side * 11.7, side, stone, 3.42);
          table(x + 2.35, side * 10.05, 1.05);
          table(x + 2.05, side * 7.12, 1.38, 4);
          if (!(hero && i === 0 && side === 1)) {
            box(jade, x - 2.88, side * 8.42, 3.6, 0.19, 1.5);
            box(linen, x - 2.84, side * 6.95, 2.24, 1.21, 0.59);
            box(sage, x - 2.84, side * 6.95, 1.96, 0.94, 0.05, 0.59);
          }
        }
        salon(side * 9.6, 0, wine);
        for (const z of [-11, -4, 4, 11]) planter(side * 15.04, z, 0.82);
      }
      break;
    }
    case 'lobby':
      for (const side of signs) {
        medallion(0, side * 11.3, 9);
        if (hero && side < 0) {
          rug(-10, -10, 6.8, 6.4, wine);
          sofa(-10, -12, -1, stone);
          for (const x of [-12.7, -7.3]) readingLamp(x, -10);
          for (const x of [-11, -9]) disc(jade, x, -8.6, 0.86, 0.86, 0.61);
        } else salon(side * 10, -10, side > 0 ? jade : wine);
        for (const z of [-12, 0, 12]) {
          if (hero) salon(side * 20, z, jade);
          else {
            rug(side * 20, z, 7, 7, wine);
            table(side * 20, z, 3, 6);
          }
        }
        for (const z of [-16, -6, 6, 16]) {
          const x = side * 15;
          const h = floor.heightM - 1.4;
          disc(ink, x, z, 1.64, 1.64, 0.46);
          disc(stone, x, z, 1.12, 1.12, h, 0.46);
          disc(gold, x, z, 1.55, 1.55, 0.22, h + 0.46);
          disc(ink, x, z, 1.83, 1.83, 0.19, h + 0.68);
        }
        if (hero) {
          for (let i = -5; i <= 5; i++) {
            trim(side * 10 + i * 0.6, 6.6, 0.16, 0.1, 1.03);
            glow(side * 10 + i * 0.6, 4.21, 0.13, 0.13, 1.8 - Math.abs(i) * 0.17, 0.58);
          }
          for (let i = -2; i <= 2; i++) disc(wine, 10 + i * 1.31, 7.48, 0.78, 0.78, 0.81);
          for (const z of [11, 15]) table(side * 10, z, 1.7, 4);
        } else salon(side * 10, 10, wine);
        for (const z of [-17, 17]) planter(side * 23.5, z, 1.58);
        for (const z of [-8, 8]) planter(side * 5.5, z, 1.25);
      }
      break;
    case 'meeting':
      if (hero) {
        rug(-12.5, 0, 15.4, 33, wine);
        box(walnut, -22.35, 0, 4.3, 15, 0.72);
        box(jade, -24.43, 0, 0.28, 15, 2.97);
        for (let i = -7; i <= 7; i++) trim(-24.22, i, 0.15, 0.16, 2.94);
        for (const x of [-16, -9]) for (const z of [-12, -6, 0, 6, 12]) table(x, z, 2.92, 6);
        for (const side of signs) {
          boardroom(10, side * 10, true);
          boardroom(20, side * 10);
          box(stone, 15, side * 10, 0.24, 17, 1.72);
        }
        salon(11, 0, jade);
        salon(20, 0, wine);
      } else {
        for (const side of signs) {
          for (const z of [-12, 0, 12]) {
            boardroom(side * 18, z);
            boardroom(side * 8.8, z);
          }
          for (const z of [-6, 6]) box(stone, side * 15, z, 19, 0.25, 1.95);
          for (const z of [-13, 0, 13]) box(walnut, side * 13.5, z, 0.2, 8, 1.95);
        }
      }
      for (const side of signs) medallion(0, side * 12, 6.5);
      break;
    case 'amenity':
      box(ink, -10, 0, 8.4, 25.8, 0.18);
      draw('water', 0, -10, 0, 7.6, 25, 0.02, 0.18);
      for (let i = -4; i <= 4; i++) {
        box(walnut, -16, i * 2.72, 2.26, 1.07, 0.34);
        box(linen, -16, i * 2.72, 2.16, 1, 0.16, 0.34);
        box(jade, -16.75, i * 2.72, 0.5, 1, 0.11, 0.5);
      }
      rug(11, -9, 9, 8, sage);
      for (const x of [9, 13]) box(jade, x, -8, 1.39, 0.78, 0.05, 0.74);
      box(walnut, 11, -9, 0.19, 7.6, 1.52);
      for (const x of [8, 10.4, 12.8, 15.2]) {
        box(ink, x, 9, 1.36, 3.65, 0.29);
        box(0x66716e, x, 9, 1.04, 3.18, 0.05, 0.29);
        for (const side of signs) trim(x + side * 0.56, 7.5, 0.13, 0.13, 1.35);
        box(ink, x, 7.5, 1.4, 0.42, 0.35, 1.35);
      }
      salon(11, 0, jade);
      for (const side of signs) {
        disc(ink, 0, side * 9, 6.6, 6.6, 0.64);
        draw('water', 0, 0, side * 9, 5.8, 5.8, 0.02, 0.64);
        for (const x of [-15, 5, 16]) planter(x, side * 13.3);
      }
      break;
    case 'mechanical':
      for (const side of signs) {
        for (const z of [-9, 0, 9]) {
          const x = side * 11;
          box(ink, x, z, 9, 6.5, 0.24);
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
          disc(ink, x, side * 10, 2.9, 2.9, 2.14);
          disc(bronze, x, side * 10, 3, 3, 0.2, 2.14);
          disc(sage, x, side * 10, 2.87, 2.87, 0.18, 2.34);
        }
        for (const offset of signs) trim(side * 16.5 + offset * 0.32, 0, 0.31, 26, 0.31, 0.4);
      }
      break;
    case 'rooftop':
      for (const x of [-7.1, 7.1]) readingLamp(x, -9);
      for (let i = -4; i <= 4; i++) {
        disc(wine, i * 1.31, -7.44, 0.78, 0.78, 0.86);
        glow(i * 1.31, -11.65, 0.43, 0.28, 0.85, 1.01);
      }
      for (const side of signs) {
        salon(side * 8, 8, jade, side < 0);
        table(side * 10.7, -8.5, 2.2, 5);
        table(side * 9, 0, 2.1, 4);
        for (const z of [-11, -6, -1, 4, 9]) planter(side * 14, z, 1.42);
        for (const z of [-3.5, 6.5]) readingLamp(side * 14, z);
      }
      disc(ink, 8, 8, 2.6, 2.6, 0.91);
      disc(bronze, 8, 8, 2.21, 2.21, 0.13, 0.91);
      for (let i = -2; i <= 2; i++) glow(8 + i * 0.34, 8, 0.29, 0.65, 0.77 - Math.abs(i) * 0.21, 1.04);
      medallion(0, 8, 6.7);
      break;
  }
}
