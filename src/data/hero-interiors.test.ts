// hero-interiors.test.ts — Phase 3 hero interior registry + geometry lifecycle.
import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  CORE_HALF,
  HERO_INTERIORS,
  HERO_STOP_COUNT,
  heroFloorHeight,
  heroInteriorForLevel,
  heroStopIndexForLevel,
} from './hero-interiors';
import { footprint } from '../scene/footprint';
import { TOWER_FLOORS } from './tower-manifest';
import { createHeroInterior, mergeBoxes } from '../scene/heroInterior';

describe('hero interior registry', () => {
  it('has the seven tour stops in order, each mapped to its manifest hero floor', () => {
    expect(HERO_STOP_COUNT).toBe(7);
    expect(HERO_INTERIORS.map((h) => h.id)).toEqual([
      'grandLobby',
      'ballroom',
      'amenitiesDeck',
      'standardRoom',
      'steakhouse',
      'signatureSuite',
      'rooftopLounge',
    ]);
    for (const h of HERO_INTERIORS) expect(TOWER_FLOORS[h.level - 1]?.hero).toBe(h.id);
    expect(HERO_INTERIORS.map((h) => h.level)).toEqual([1, 3, 5, 12, 25, 47, 50]);
  });

  it('looks up by level and returns null for non-hero floors', () => {
    expect(heroInteriorForLevel(47)?.name).toBe('Signature Suite');
    expect(heroInteriorForLevel(23)).toBeNull();
    expect(heroStopIndexForLevel(50)).toBe(6);
    expect(heroStopIndexForLevel(2)).toBe(-1);
  });

  it('keeps every part inside the plate, below the ceiling and out of the core', () => {
    for (const h of HERO_INTERIORS) {
      const height = heroFloorHeight(h);
      const { w, d } = footprint(TOWER_FLOORS[h.level - 1]!);
      for (const p of [...h.partitions, ...h.furniture]) {
        expect(Math.abs(p.x) + p.sx / 2, `${h.id} x`).toBeLessThanOrEqual(w / 2 + 0.01);
        expect(Math.abs(p.z) + p.sz / 2, `${h.id} z`).toBeLessThanOrEqual(d / 2 + 0.01);
        expect(p.y - p.sy / 2, `${h.id} floor`).toBeGreaterThanOrEqual(-0.001);
        expect(p.y + p.sy / 2, `${h.id} ceiling`).toBeLessThanOrEqual(height + 0.001);
        const inCore = Math.abs(p.x) - p.sx / 2 < CORE_HALF && Math.abs(p.z) - p.sz / 2 < CORE_HALF;
        expect(inCore, `${h.id} part in core`).toBe(false);
      }
    }
  });

  it('has partitions, furniture and 3-4 uniquely named labels per interior', () => {
    for (const h of HERO_INTERIORS) {
      expect(h.partitions.length).toBeGreaterThan(0);
      expect(h.furniture.length).toBeGreaterThan(0);
      expect(h.labels.length).toBeGreaterThanOrEqual(3);
      expect(h.labels.length).toBeLessThanOrEqual(4);
      expect(new Set(h.labels.map((l) => l.id)).size).toBe(h.labels.length);
    }
  });
});

describe('hero interior geometry lifecycle', () => {
  it('merges N boxes into a single 24N-vertex / 12N-triangle geometry', () => {
    const spec = HERO_INTERIORS[0]!;
    const parts = [...spec.partitions, ...spec.furniture];
    const geo = mergeBoxes(parts);
    expect(geo.getAttribute('position').count).toBe(parts.length * 24);
    expect(geo.getIndex()?.count).toBe(parts.length * 36);
    geo.dispose();
  });

  it('builds only for the shown hero floor and disposes geometry on hide', () => {
    const hero = createHeroInterior();
    expect(hero.group.children.length).toBe(0);
    expect(hero.show(23)).toBe(false);
    expect(hero.group.children.length).toBe(0);

    expect(hero.show(12)).toBe(true);
    expect(hero.group.children.length).toBe(1);
    const first = (hero.group.children[0] as THREE.Mesh).geometry;
    const spy = vi.spyOn(first, 'dispose');
    expect(hero.labelAnchors().length).toBe(HERO_INTERIORS[3]!.labels.length);

    // Re-showing the same floor reuses the geometry; switching floors replaces it.
    expect(hero.show(12)).toBe(true);
    expect(spy).not.toHaveBeenCalled();
    expect(hero.show(47)).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(hero.group.children.length).toBe(1);

    const second = (hero.group.children[0] as THREE.Mesh).geometry;
    const spy2 = vi.spyOn(second, 'dispose');
    hero.hide();
    expect(spy2).toHaveBeenCalledTimes(1);
    expect(hero.group.children.length).toBe(0);
    expect(hero.group.visible).toBe(false);
    expect(hero.labelAnchors()).toEqual([]);
    hero.dispose();
  });
});
