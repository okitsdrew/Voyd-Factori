import Phaser from 'phaser';
import { saveConfig } from './config/save';
import { browserStore, SaveManager } from './core/save';
import { assertDataIsValid } from './data/validate';
import { rememberTweaks } from './dev/tweakStorage';
import { FactoryScene } from './scenes/FactoryScene';
import { migrations, parseGameState, SAVE_KEY, SAVE_VERSION } from './sim/saveFormat';
import { Simulation } from './sim/Simulation';
import './style.css';

assertDataIsValid();
const store = browserStore();
// Before the first game is made, so a tweaked starting floor size counts.
rememberTweaks(store);

const sim = new Simulation();
const save = new SaveManager(
  { key: SAVE_KEY, version: SAVE_VERSION, migrations, parse: parseGameState, store },
  () => sim.state,
  () => saveConfig.autosaveSeconds * 1000,
);
const scene = new FactoryScene({
  sim,
  save,
  floorElement: document.getElementById('floor')!,
  sideElement: document.getElementById('side')!,
});

new Phaser.Game({
  parent: 'floor',
  backgroundColor: getComputedStyle(document.body).backgroundColor,
  scale: { mode: Phaser.Scale.RESIZE },
  render: { pixelArt: true },
  banner: false,
  audio: { noAudio: true },
  scene,
});

// Let go of a button after a mouse click, so Space goes back to pausing the game.
document.addEventListener('click', (event) => {
  if (event.detail > 0 && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
});

/** For the smoke test and for poking at the game from the browser console. */
const debug = { sim, save, scene };
declare global {
  interface Window {
    voyd: typeof debug;
  }
}
window.voyd = debug;
