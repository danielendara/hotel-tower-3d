import { describe, expect, it, vi } from 'vitest';
import {
  attachContextLoss,
  CONTEXT_INITIAL,
  contextLossReducer,
  DEFAULT_RESTORE_TIMEOUT_MS,
  resolveRestoreTimeout,
  type ContextLossHooks,
  type ContextLossState,
  type GlPhase,
} from './contextLoss';

describe('contextLossReducer', () => {
  it('LOST pauses, announces and starts the restore timer', () => {
    const step = contextLossReducer(CONTEXT_INITIAL, { type: 'LOST' });
    expect(step.state.phase).toBe('lost');
    expect(step.effects).toEqual(['PAUSE', 'ANNOUNCE_LOST', 'START_TIMER']);
  });

  it('a second LOST while lost is a no-op (no duplicate timer)', () => {
    const lost = contextLossReducer(CONTEXT_INITIAL, { type: 'LOST' }).state;
    const again = contextLossReducer(lost, { type: 'LOST' });
    expect(again.effects).toEqual([]);
    expect(again.state).toBe(lost);
  });

  it('RESTORED clears the timer and rebuilds; REBUILD_OK resumes and announces', () => {
    const lost = contextLossReducer(CONTEXT_INITIAL, { type: 'LOST' }).state;
    const restoring = contextLossReducer(lost, { type: 'RESTORED' });
    expect(restoring.effects).toEqual(['CLEAR_TIMER', 'REBUILD']);
    const ok = contextLossReducer(restoring.state, { type: 'REBUILD_OK' });
    expect(ok.state).toEqual(CONTEXT_INITIAL);
    expect(ok.effects).toEqual(['RESUME', 'ANNOUNCE_RESTORED']);
  });

  it('TIMEOUT while lost falls back and announces', () => {
    const lost = contextLossReducer(CONTEXT_INITIAL, { type: 'LOST' }).state;
    const step = contextLossReducer(lost, { type: 'TIMEOUT' });
    expect(step.state.phase).toBe('fallback');
    expect(step.effects).toEqual(['SHOW_FALLBACK', 'ANNOUNCE_FALLBACK']);
  });

  it('REBUILD_FAILED falls back', () => {
    const rebuilding: ContextLossState = { phase: 'lost', rebuilding: true };
    const step = contextLossReducer(rebuilding, { type: 'REBUILD_FAILED' });
    expect(step.state.phase).toBe('fallback');
    expect(step.effects).toContain('SHOW_FALLBACK');
  });

  it('ignores a stale TIMEOUT once rebuilding, and RESTORED/TIMEOUT while running', () => {
    expect(contextLossReducer({ phase: 'lost', rebuilding: true }, { type: 'TIMEOUT' }).effects).toEqual([]);
    expect(contextLossReducer(CONTEXT_INITIAL, { type: 'RESTORED' }).effects).toEqual([]);
    expect(contextLossReducer(CONTEXT_INITIAL, { type: 'TIMEOUT' }).effects).toEqual([]);
    expect(contextLossReducer(CONTEXT_INITIAL, { type: 'REBUILD_OK' }).effects).toEqual([]);
  });

  it('fallback is terminal', () => {
    const fb: ContextLossState = { phase: 'fallback', rebuilding: false };
    for (const type of ['LOST', 'RESTORED', 'TIMEOUT', 'REBUILD_OK', 'REBUILD_FAILED'] as const) {
      expect(contextLossReducer(fb, { type }).effects).toEqual([]);
    }
  });
});

describe('resolveRestoreTimeout', () => {
  it('defaults to 5 s and ignores overrides unless explicitly allowed', () => {
    expect(resolveRestoreTimeout(null, true)).toBe(DEFAULT_RESTORE_TIMEOUT_MS);
    expect(resolveRestoreTimeout('300', false)).toBe(DEFAULT_RESTORE_TIMEOUT_MS);
  });
  it('accepts sane overrides and rejects junk / out-of-range values', () => {
    expect(resolveRestoreTimeout('300', true)).toBe(300);
    expect(resolveRestoreTimeout('10', true)).toBe(DEFAULT_RESTORE_TIMEOUT_MS);
    expect(resolveRestoreTimeout('999999', true)).toBe(DEFAULT_RESTORE_TIMEOUT_MS);
    expect(resolveRestoreTimeout('abc', true)).toBe(DEFAULT_RESTORE_TIMEOUT_MS);
  });
});

function fixture(opts: { rebuildThrows?: boolean } = {}) {
  const target = new EventTarget();
  const addSpy = vi.spyOn(target, 'addEventListener');
  const removeSpy = vi.spyOn(target, 'removeEventListener');
  const calls: string[] = [];
  const phases: Array<[GlPhase, string[]]> = [];
  const hooks: ContextLossHooks = {
    pause: () => calls.push('pause'),
    rebuild: () => {
      calls.push('rebuild');
      if (opts.rebuildThrows) throw new Error('boom');
    },
    resume: () => calls.push('resume'),
    showFallback: () => calls.push('fallback'),
    onPhase: (phase, effects) => phases.push([phase, [...effects]]),
  };
  vi.useFakeTimers();
  const ctl = attachContextLoss(target, hooks, { timeoutMs: 5000 });
  const lose = (): Event => {
    const e = new Event('webglcontextlost', { cancelable: true });
    target.dispatchEvent(e);
    return e;
  };
  const restore = (): void => {
    target.dispatchEvent(new Event('webglcontextrestored'));
  };
  return { target, addSpy, removeSpy, calls, phases, ctl, lose, restore };
}

describe('attachContextLoss', () => {
  it('preventDefault()s the lost event and pauses', () => {
    const f = fixture();
    const e = f.lose();
    expect(e.defaultPrevented).toBe(true);
    expect(f.calls).toEqual(['pause']);
    expect(f.ctl.getPhase()).toBe('lost');
    f.ctl.detach();
    vi.useRealTimers();
  });

  it('restores: rebuild then resume, timer cancelled (no late fallback)', () => {
    const f = fixture();
    f.lose();
    f.restore();
    expect(f.calls).toEqual(['pause', 'rebuild', 'resume']);
    expect(f.ctl.getPhase()).toBe('running');
    vi.advanceTimersByTime(10_000);
    expect(f.calls).not.toContain('fallback');
    expect(f.phases.map(([p]) => p)).toEqual(['lost', 'running']);
    f.ctl.detach();
    vi.useRealTimers();
  });

  it('falls back when not restored within the timeout', () => {
    const f = fixture();
    f.lose();
    vi.advanceTimersByTime(4999);
    expect(f.calls).toEqual(['pause']);
    vi.advanceTimersByTime(1);
    expect(f.calls).toEqual(['pause', 'fallback']);
    expect(f.ctl.getPhase()).toBe('fallback');
    f.restore(); // too late: terminal
    expect(f.calls).toEqual(['pause', 'fallback']);
    f.ctl.detach();
    vi.useRealTimers();
  });

  it('falls back when the rebuild throws', () => {
    const f = fixture({ rebuildThrows: true });
    f.lose();
    f.restore();
    expect(f.calls).toEqual(['pause', 'rebuild', 'fallback']);
    expect(f.ctl.getPhase()).toBe('fallback');
    expect(f.phases.map(([p]) => p)).toEqual(['lost', 'fallback']);
    f.ctl.detach();
    vi.useRealTimers();
  });

  it('supports repeated lose/restore cycles without re-adding listeners', () => {
    const f = fixture();
    for (let i = 0; i < 3; i += 1) {
      f.lose();
      f.restore();
    }
    expect(f.calls.filter((c) => c === 'rebuild')).toHaveLength(3);
    expect(f.addSpy).toHaveBeenCalledTimes(2);
    f.ctl.detach();
    expect(f.removeSpy).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('detach() stops reacting and cancels the pending timer', () => {
    const f = fixture();
    f.lose();
    f.ctl.detach();
    vi.advanceTimersByTime(10_000);
    f.restore();
    expect(f.calls).toEqual(['pause']);
    vi.useRealTimers();
  });
});
