import {
  configSections,
  exportTweaks,
  importTweaks,
  onConfigChange,
  resetAllConfig,
  resetConfigValue,
  setConfigValue,
  type ConfigSection,
  type NumberMeta,
} from '../config/registry';
import { simConfig } from '../config/sim';
import { copyText, downloadText, pickTextFile } from '../core/files';
import type { Clock } from '../sim/clock';
import type { Simulation } from '../sim/Simulation';
import { CalcPanel } from './CalcPanel';

const SPEEDS = [1, 2, 5, 10];
const FAST_FORWARD_MINUTES = [1, 10, 60];

/** Tools for testing and tuning. The settings list builds itself from every `defineConfig`. */
export class DevMenu {
  private readonly root = document.createElement('div');
  private readonly toggleButton = button('DEV', () => this.toggle());
  private readonly status = document.createElement('p');
  private readonly copyBox = Object.assign(document.createElement('textarea'), { readOnly: true, hidden: true, ariaLabel: 'Text to copy' });
  /** Buttons stay above the long list of settings, whoever adds them and whenever. */
  private readonly actions = document.createElement('div');
  private readonly settings = document.createElement('div');
  private readonly groups = new Map<string, HTMLElement>();

  constructor(
    private readonly sim: Simulation,
    private readonly clock: Clock,
    onTimeChange: () => void,
  ) {
    this.root.id = 'dev-menu';
    this.root.hidden = true;
    this.toggleButton.id = 'dev-toggle';
    this.toggleButton.title = 'Backtick key (`)';
    this.status.className = 'hint';
    this.status.setAttribute('role', 'status');
    const title = document.createElement('h1');
    title.textContent = 'Dev menu';
    const close = button('Close', () => this.toggle());
    this.root.append(title, close, this.status, this.copyBox, this.actions, this.settings);
    // First in the page, so the factory floor shrinks beside it instead of hiding under it.
    document.body.prepend(this.root);
    document.body.append(this.toggleButton);
    window.addEventListener('keydown', (event) => {
      if (event.key === '`' && !(event.target instanceof HTMLInputElement)) this.toggle();
    });

    const setTime = (change: () => void) => () => {
      change();
      onTimeChange();
      this.reportTime();
    };
    this.addButton('Time', 'Pause / resume', setTime(() => (clock.paused = !clock.paused)));
    this.addButton('Time', 'One tick', setTime(() => {
      clock.paused = true;
      sim.run(1);
    }));
    for (const speed of SPEEDS) this.addButton('Time', `×${speed}`, setTime(() => (clock.speed = speed)));
    for (const minutes of FAST_FORWARD_MINUTES) {
      this.addButton('Time', `Skip ${minutes} min`, setTime(() => sim.run(minutes * 60 * simConfig.ticksPerSecond)));
    }

    this.addPanel('Rate calculator', new CalcPanel().root);
    this.addButton('Tweaks', 'Export', () => downloadText('voyd-tweaks.json', JSON.stringify(exportTweaks(), null, 2)));
    this.addButton('Tweaks', 'Copy', () => this.copy(JSON.stringify(exportTweaks()), 'Tweaks copied. Paste them in a message to Claude.'));
    this.addButton('Tweaks', 'Import', () => pickTextFile((text) => this.loadTweaks(text)));
    this.addButton('Tweaks', 'Reset all', () => resetAllConfig());
    for (const section of configSections()) this.addSettings(section);
  }

  toggle(): void {
    this.root.hidden = !this.root.hidden;
    this.toggleButton.hidden = !this.root.hidden;
    // Phaser only re-measures the floor when the window says it was resized.
    window.dispatchEvent(new Event('resize'));
    if (!this.root.hidden) this.reportTime();
  }

  /** Lets a system add something bigger than a button, above the settings. */
  addPanel(group: string, panel: HTMLElement): void {
    this.group(this.actions, group).append(panel);
  }

  /** Lets any system or scene add its own button. Groups appear in the order they're first used. */
  addButton(group: string, label: string, onClick: () => void): void {
    const section = this.group(this.actions, group);
    let row = section.querySelector<HTMLElement>(':scope > .row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'row';
      section.append(row);
    }
    row.append(button(label, onClick));
  }

  say(text: string): void {
    this.status.textContent = text;
    this.copyBox.hidden = true;
  }

  /** Copies text for pasting elsewhere. If the browser refuses, shows it ready to copy by hand. */
  copy(text: string, done: string): void {
    void copyText(text).then((worked) => {
      this.say(worked ? done : 'The browser blocked copying. Press Ctrl+C to copy this:');
      if (worked) return;
      this.copyBox.value = text;
      this.copyBox.hidden = false;
      this.copyBox.select();
    });
  }

  private reportTime(): void {
    const seconds = Math.floor(this.sim.state.tick / simConfig.ticksPerSecond);
    const clock = `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
    this.say(`Game time ${clock} (tick ${this.sim.state.tick}), ${this.clock.paused ? 'paused' : `running at ×${this.clock.speed}`}.`);
  }

  private loadTweaks(text: string): void {
    let tweaks: unknown;
    try {
      tweaks = JSON.parse(text);
    } catch {
      this.say('That file could not be read.');
      return;
    }
    this.say(importTweaks(tweaks).join(' ') || 'Tweaks loaded.');
  }

  private group(parent: HTMLElement, name: string): HTMLElement {
    let section = this.groups.get(name);
    if (!section) {
      section = document.createElement('section');
      const heading = document.createElement('h2');
      heading.textContent = name;
      section.append(heading);
      this.groups.set(name, section);
      parent.append(section);
    }
    return section;
  }

  private addSettings(section: ConfigSection): void {
    for (const [key, meta] of Object.entries(section.meta)) {
      const row = document.createElement('div');
      row.className = 'setting';
      const label = document.createElement('label');
      label.textContent = meta.label;
      const main = document.createElement('input');
      main.id = `setting-${section.name}-${key}`;
      label.htmlFor = main.id;
      const inputs = [main];
      const original = section.defaults[key];

      const change = (value: unknown) => {
        const problem = setConfigValue(section.name, key, value);
        if (problem) {
          this.say(problem);
          refresh();
        }
      };
      if (typeof original === 'number') {
        const slider = document.createElement('input');
        inputs.push(slider);
        main.type = 'number';
        slider.type = 'range';
        slider.setAttribute('aria-label', meta.label);
        const { min, max, step } = meta as NumberMeta;
        for (const input of inputs) Object.assign(input, { min, max, step });
        slider.oninput = () => change(slider.valueAsNumber);
        main.onchange = () => change(main.valueAsNumber);
      } else if (typeof original === 'boolean') {
        main.type = 'checkbox';
        main.onchange = () => change(main.checked);
      } else {
        main.type = 'color';
        main.oninput = () => change(main.value);
      }

      const reset = button('Reset', () => resetConfigValue(section.name, key));
      reset.className = 'reset';
      reset.setAttribute('aria-label', `Reset ${meta.label}`);
      const refresh = () => {
        const value = section.values[key];
        for (const input of inputs) {
          if (typeof value === 'boolean') input.checked = value;
          else input.value = String(value);
        }
        row.classList.toggle('changed', value !== original);
      };
      row.append(label, main, reset, ...inputs.slice(1));
      this.group(this.settings, section.group).append(row);
      onConfigChange(refresh);
      refresh();
    }
  }
}

function button(label: string, onclick: () => void): HTMLButtonElement {
  return Object.assign(document.createElement('button'), { textContent: label, onclick });
}
