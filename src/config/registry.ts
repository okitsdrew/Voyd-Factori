// Every tunable number, switch and colour in the game is registered here, so the dev menu can
// list it, change it live, and export the changes.

export type ConfigValue = number | boolean | string;

export interface NumberMeta {
  label: string;
  min: number;
  max: number;
  step: number;
}
export interface OtherMeta {
  label: string;
}
type Widen<V> = V extends number ? number : V extends boolean ? boolean : string;
type MetaFor<V> = V extends number ? NumberMeta : OtherMeta;

export interface ConfigSection {
  name: string;
  group: string;
  defaults: Readonly<Record<string, ConfigValue>>;
  values: Record<string, ConfigValue>;
  meta: Readonly<Record<string, NumberMeta | OtherMeta>>;
}

/** Only the values that differ from their defaults: `{ sectionName: { key: value } }`. */
export type Tweaks = Record<string, Record<string, ConfigValue>>;

const sections = new Map<string, ConfigSection>();
const listeners = new Set<() => void>();

/**
 * Registers a section and returns its live values. Read them where they're used
 * (`simConfig.ticksPerSecond`) rather than copying them, so dev menu changes apply at once.
 * Numbers are for numbers, `#rrggbb` strings for colours, booleans for switches.
 */
export function defineConfig<T extends Record<string, ConfigValue>>(
  name: string,
  group: string,
  defaults: T,
  meta: { [K in keyof T]: MetaFor<T[K]> },
): Readonly<{ [K in keyof T]: Widen<T[K]> }> {
  if (sections.has(name)) throw new Error(`Config section "${name}" is defined twice.`);
  const section: ConfigSection = { name, group, defaults: { ...defaults }, values: { ...defaults }, meta };
  for (const [key, value] of Object.entries(defaults)) {
    const problem = problemWith(section, key, value);
    if (problem) throw new Error(`Bad default: ${problem}`);
  }
  sections.set(name, section);
  return section.values as Readonly<{ [K in keyof T]: Widen<T[K]> }>;
}

export function configSections(): ConfigSection[] {
  return [...sections.values()];
}

export function onConfigChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Changes one value. Returns what was wrong with it, or null if it was applied. */
export function setConfigValue(name: string, key: string, value: unknown): string | null {
  const section = sections.get(name);
  if (!section) return `There is no config section "${name}".`;
  const problem = problemWith(section, key, value);
  if (problem) return problem;
  section.values[key] = value as ConfigValue;
  notify();
  return null;
}

export function resetConfigValue(name: string, key: string): void {
  const section = sections.get(name);
  const original = section?.defaults[key];
  if (!section || original === undefined) return;
  section.values[key] = original;
  notify();
}

export function resetAllConfig(): void {
  for (const section of sections.values()) Object.assign(section.values, section.defaults);
  notify();
}

export function exportTweaks(): Tweaks {
  const tweaks: Tweaks = {};
  for (const { name, values, defaults } of sections.values()) {
    const changed = Object.entries(values).filter(([key, value]) => value !== defaults[key]);
    if (changed.length > 0) tweaks[name] = Object.fromEntries(changed);
  }
  return tweaks;
}

/**
 * Replaces all current tweaks with these. Good values are applied even if others are bad;
 * the returned list says what was skipped and why.
 */
export function importTweaks(tweaks: unknown): string[] {
  if (!isRecord(tweaks)) return ['That is not a tweaks file.'];
  for (const section of sections.values()) Object.assign(section.values, section.defaults);
  const problems: string[] = [];
  for (const [name, values] of Object.entries(tweaks)) {
    const section = sections.get(name);
    if (!section || !isRecord(values)) {
      problems.push(`There is no config section "${name}".`);
      continue;
    }
    for (const [key, value] of Object.entries(values)) {
      const problem = problemWith(section, key, value);
      if (problem) problems.push(problem);
      else section.values[key] = value as ConfigValue;
    }
  }
  notify();
  return problems;
}

function problemWith(section: ConfigSection, key: string, value: unknown): string | null {
  const where = `${section.name}.${key}`;
  if (!Object.hasOwn(section.defaults, key)) return `There is no setting ${where}.`;
  const original = section.defaults[key];
  if (typeof value !== typeof original) return `${where} should be a ${typeof original}.`;
  if (typeof value === 'number') {
    const { min, max } = section.meta[key] as NumberMeta;
    if (!(value >= min && value <= max)) return `${where} should be between ${min} and ${max}.`;
  }
  if (typeof value === 'string' && !/^#[0-9a-f]{6}$/i.test(value)) return `${where} should be a colour like #aabbcc.`;
  return null;
}

function notify(): void {
  for (const listener of listeners) listener();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
