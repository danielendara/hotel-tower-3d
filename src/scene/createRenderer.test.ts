import { describe, expect, it, vi } from 'vitest';

vi.mock('three', async (importOriginal) => {
  const actual = await importOriginal<typeof import('three')>();
  class MockWebGLRenderer {
    outputColorSpace = actual.SRGBColorSpace;
    setPixelRatio = vi.fn();
    setSize = vi.fn();
    getPixelRatio = () => 1;
    render = vi.fn();
    dispose = vi.fn();
    getContext(): { isContextLost: () => boolean } {
      return { isContextLost: () => false };
    }
  }
  return { ...actual, WebGLRenderer: MockWebGLRenderer };
});

import * as THREE from 'three';
import { createRenderer } from './createRenderer';

function mockCanvas(): HTMLCanvasElement {
  return {
    width: 800,
    height: 600,
    style: {} as CSSStyleDeclaration,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as HTMLCanvasElement;
}

describe('createRenderer releaseGpu', () => {
  it('disposes shadow maps on lights that own a shadow', () => {
    const ctx = createRenderer(mockCanvas());
    const dirLights = ctx.scene.children.filter(
      (c): c is THREE.DirectionalLight => c instanceof THREE.DirectionalLight,
    );
    expect(dirLights.length).toBeGreaterThan(0);
    const disposes = dirLights.map((light) => vi.spyOn(light.shadow, 'dispose'));

    ctx.releaseGpu();

    for (const spy of disposes) {
      expect(spy).toHaveBeenCalledOnce();
    }
  });

  it('releaseGpu is idempotent', () => {
    const ctx = createRenderer(mockCanvas());
    const sun = ctx.scene.children.find(
      (c): c is THREE.DirectionalLight => c instanceof THREE.DirectionalLight,
    );
    const disposeSpy = vi.spyOn(sun!.shadow, 'dispose');
    ctx.releaseGpu();
    ctx.releaseGpu();
    expect(disposeSpy).toHaveBeenCalledOnce();
  });
});