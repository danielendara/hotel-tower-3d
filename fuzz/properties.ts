import { always, eventually, now } from '@antithesishq/bombadil';
import { extract } from '@antithesishq/bombadil/browser';

export * from '@antithesishq/bombadil/browser/defaults';

// Reads the HUD in index.html. Every part is optional: with WebGL missing the page
// shows the static floor list instead of the HUD, and these properties then hold trivially.
const hud = extract((state) => {
  const doc = state.document;
  const pressed = (el: Element | null) => el?.getAttribute('aria-pressed') ?? '';
  const modeButtons = Array.from(doc.querySelectorAll('[data-mode]'));
  const byId = (id: string) => doc.getElementById(id);
  const slider = (id: string) => (byId(id) as HTMLInputElement | null)?.value ?? '';
  const text = (id: string) => byId(id)?.textContent ?? '';
  const disabled = (id: string) => (byId(id) as HTMLButtonElement | null)?.disabled ?? false;
  const lighting = byId('lighting-toggle');
  return {
    present: byId('hud-body') !== null,
    modes: {
      count: modeButtons.length,
      pressedCount: modeButtons.filter((b) => pressed(b) === 'true').length,
    },
    explode: { slider: slider('explode'), label: text('explode-value') },
    floor: { slider: slider('floor'), label: text('floor-value') },
    tour: {
      startDisabled: disabled('tour-start'),
      prevDisabled: disabled('tour-prev'),
      nextDisabled: disabled('tour-next'),
      exitDisabled: disabled('tour-exit'),
    },
    lighting: {
      pressed: pressed(lighting),
      label: lighting?.getAttribute('aria-label') ?? '',
      text: lighting?.textContent?.trim() ?? '',
    },
  };
});

function modeAndReadoutsAgree(): boolean {
  const { present, modes, explode, floor } = hud.current;
  if (!present) return true;
  return (
    modes.count === 2 &&
    modes.pressedCount === 1 &&
    explode.label === explode.slider + '%' &&
    floor.label === 'L' + floor.slider
  );
}

function tourButtonsMatchTourState(): boolean {
  const { present, tour } = hud.current;
  if (!present) return true;
  const active = !tour.exitDisabled;
  return tour.startDisabled === active && (active || (tour.prevDisabled && tour.nextDisabled));
}

function duskToggleMatchesItsLabels(): boolean {
  const { present, lighting } = hud.current;
  if (!present) return true;
  const dusk = lighting.pressed === 'true';
  return (
    (dusk || lighting.pressed === 'false') &&
    lighting.text === (dusk ? 'Dusk lighting: on' : 'Dusk lighting: off') &&
    lighting.label === (dusk ? 'Switch to day lighting' : 'Switch to dusk lighting')
  );
}

// Overview/Exploded always has exactly one pressed, and the "Band explode NN%" and
// "Floor LNN" readouts always match their sliders (a hash edit or click settles within a second).
export const hudReadoutsMatchControls = always(
  now(modeAndReadoutsAgree).or(eventually(modeAndReadoutsAgree).within(1, 'seconds')),
);

// The hero tour's buttons follow its state: Start is off while a tour runs, Exit is on only then,
// and Prev/Next stay off until a tour has started.
export const tourButtonsFollowTour = always(
  now(tourButtonsMatchTourState).or(eventually(tourButtonsMatchTourState).within(1, 'seconds')),
);

// The dusk lighting button's pressed state, visible text and screen-reader label always tell the same story.
export const duskToggleTellsOneStory = always(
  now(duskToggleMatchesItsLabels).or(eventually(duskToggleMatchesItsLabels).within(1, 'seconds')),
);
