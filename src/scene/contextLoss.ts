// contextLoss.ts — Phase 4 WebGL context-loss recovery.
// A pure state machine (`contextLossReducer`) decides what happens; a thin
// controller (`attachContextLoss`) wires it to the canvas events, one timer and
// the host's hooks. The canvas listeners are attached exactly once and removed
// by the returned `detach`, so a lost/restored cycle never duplicates them.

export type GlPhase = 'running' | 'lost' | 'fallback';

export type ContextLossEvent =
  | { type: 'LOST' }
  | { type: 'RESTORED' }
  | { type: 'TIMEOUT' }
  | { type: 'REBUILD_OK' }
  | { type: 'REBUILD_FAILED' };

export type ContextLossEffect =
  | 'PAUSE'
  | 'START_TIMER'
  | 'CLEAR_TIMER'
  | 'REBUILD'
  | 'RESUME'
  | 'SHOW_FALLBACK'
  | 'ANNOUNCE_LOST'
  | 'ANNOUNCE_RESTORED'
  | 'ANNOUNCE_FALLBACK';

export interface ContextLossState {
  phase: GlPhase;
  /** True between 'webglcontextrestored' and the rebuild result. */
  rebuilding: boolean;
}

export const CONTEXT_INITIAL: ContextLossState = { phase: 'running', rebuilding: false };

export interface ContextLossStep {
  state: ContextLossState;
  effects: ContextLossEffect[];
}

const none = (state: ContextLossState): ContextLossStep => ({ state, effects: [] });

const FALLBACK_STEP = (effects: ContextLossEffect[]): ContextLossStep => ({
  state: { phase: 'fallback', rebuilding: false },
  effects: [...effects, 'SHOW_FALLBACK', 'ANNOUNCE_FALLBACK'],
});

export function contextLossReducer(state: ContextLossState, event: ContextLossEvent): ContextLossStep {
  if (state.phase === 'fallback') return none(state); // terminal: the static view stays
  switch (event.type) {
    case 'LOST':
      if (state.phase === 'lost') return none(state);
      return {
        state: { phase: 'lost', rebuilding: false },
        effects: ['PAUSE', 'ANNOUNCE_LOST', 'START_TIMER'],
      };
    case 'RESTORED':
      if (state.phase !== 'lost' || state.rebuilding) return none(state);
      return { state: { phase: 'lost', rebuilding: true }, effects: ['CLEAR_TIMER', 'REBUILD'] };
    case 'TIMEOUT':
      if (state.phase !== 'lost' || state.rebuilding) return none(state);
      return FALLBACK_STEP([]);
    case 'REBUILD_OK':
      if (!state.rebuilding) return none(state);
      return { state: CONTEXT_INITIAL, effects: ['RESUME', 'ANNOUNCE_RESTORED'] };
    case 'REBUILD_FAILED':
      if (!state.rebuilding) return none(state);
      return FALLBACK_STEP([]);
  }
}

export const DEFAULT_RESTORE_TIMEOUT_MS = 5000;

/** The test hook may shorten the timeout, but only inside a sane window. */
export function resolveRestoreTimeout(raw: string | null, allowOverride: boolean): number {
  if (!allowOverride || raw === null || !/^\d+$/.test(raw)) return DEFAULT_RESTORE_TIMEOUT_MS;
  const ms = Number(raw);
  return ms >= 50 && ms <= 60_000 ? ms : DEFAULT_RESTORE_TIMEOUT_MS;
}

export interface ContextLossTarget {
  addEventListener: (type: string, listener: (e: Event) => void) => void;
  removeEventListener: (type: string, listener: (e: Event) => void) => void;
}

export interface ContextLossHooks {
  /** Stop rendering and cancel any pending animation frames. */
  pause: () => void;
  /** Rebuild renderer resources and redraw from current state. May throw. */
  rebuild: () => void;
  /** Resume normal rendering after a successful rebuild. */
  resume: () => void;
  showFallback: () => void;
  /** Called for each step that has something to announce (status text, data attributes). */
  onPhase: (phase: GlPhase, effects: readonly ContextLossEffect[]) => void;
}

export interface ContextLossOptions {
  timeoutMs: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
}

export interface ContextLossController {
  getPhase: () => GlPhase;
  detach: () => void;
}

export function attachContextLoss(
  target: ContextLossTarget,
  hooks: ContextLossHooks,
  options: ContextLossOptions,
): ContextLossController {
  const setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = options.clearTimer ?? ((id) => clearTimeout(id as ReturnType<typeof setTimeout>));
  let state = CONTEXT_INITIAL;
  let timer: unknown = null;

  function send(event: ContextLossEvent): void {
    const step = contextLossReducer(state, event);
    state = step.state;
    const announces = step.effects.some((e) => e.startsWith('ANNOUNCE_'));
    // Report before running effects so a nested rebuild result (RESUME or
    // FALLBACK) is always reported after the step that caused it.
    if (announces) hooks.onPhase(step.state.phase, step.effects);
    for (const effect of step.effects) run(effect);
  }

  function run(effect: ContextLossEffect): void {
    switch (effect) {
      case 'PAUSE':
        hooks.pause();
        break;
      case 'START_TIMER':
        timer = setTimer(() => {
          timer = null;
          send({ type: 'TIMEOUT' });
        }, options.timeoutMs);
        break;
      case 'CLEAR_TIMER':
        if (timer !== null) clearTimer(timer);
        timer = null;
        break;
      case 'REBUILD':
        try {
          hooks.rebuild();
        } catch (err) {
          console.warn(err);
          send({ type: 'REBUILD_FAILED' });
          return;
        }
        send({ type: 'REBUILD_OK' });
        break;
      case 'RESUME':
        hooks.resume();
        break;
      case 'SHOW_FALLBACK':
        hooks.showFallback();
        break;
      case 'ANNOUNCE_LOST':
      case 'ANNOUNCE_RESTORED':
      case 'ANNOUNCE_FALLBACK':
        break; // surfaced through onPhase(effects)
    }
  }

  const onLost = (e: Event): void => {
    // Without preventDefault the browser never fires 'webglcontextrestored'.
    e.preventDefault();
    send({ type: 'LOST' });
  };
  const onRestored = (): void => send({ type: 'RESTORED' });

  target.addEventListener('webglcontextlost', onLost);
  target.addEventListener('webglcontextrestored', onRestored);

  return {
    getPhase: () => state.phase,
    detach: () => {
      target.removeEventListener('webglcontextlost', onLost);
      target.removeEventListener('webglcontextrestored', onRestored);
      if (timer !== null) clearTimer(timer);
      timer = null;
    },
  };
}
