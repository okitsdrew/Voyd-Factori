import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { memoryStore, SaveManager, type KeyValueStore, type Migration } from './save';

interface Coins {
  coins: number;
}
let store: KeyValueStore;
let state: Coins;
beforeEach(() => {
  vi.useFakeTimers();
  store = memoryStore();
  state = { coins: 3 };
});
afterEach(() => void vi.useRealTimers());

function manager(version = 2, migrations: Record<number, Migration> = {}) {
  const parse = (raw: unknown) => {
    const coins = (raw as Coins).coins;
    if (typeof coins !== 'number') throw new Error('No coins.');
    return { coins };
  };
  return new SaveManager<Coins>({ key: 'k', version, migrations, parse, store }, () => state, () => 1000);
}

test('many requests make one write, and it loads back', () => {
  const write = vi.spyOn(store, 'setItem');
  const save = manager();
  save.enable();
  save.request();
  save.request();
  expect(write).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(write).toHaveBeenCalledTimes(1);
  expect(manager().load()).toEqual({ status: 'ok', state: { coins: 3 } });
});

test('nothing is written until saving is enabled', () => {
  const save = manager();
  save.request();
  vi.advanceTimersByTime(5000);
  expect(save.flush()).toBe(false);
  expect(manager().load()).toEqual({ status: 'empty' });
});

test('an old save is migrated when there is a migration', () => {
  store.setItem('k', '{"version":1,"state":{"gold":7}}');
  const save = manager(2, { 1: (old) => ({ coins: (old as { gold: number }).gold }) });
  expect(save.load()).toEqual({ status: 'ok', state: { coins: 7 } });
});

test.each([
  ['an old version with no migration', '{"version":1,"state":{}}', 'older version'],
  ['a newer version', '{"version":9,"state":{}}', 'newer version'],
  ['broken text', '{oops', 'damaged'],
  ['contents that fail the check', '{"version":2,"state":{}}', 'No coins'],
])('%s is backed up, not lost', (_name, text, reason) => {
  store.setItem('k', text);
  const save = manager();
  expect(save.load()).toMatchObject({ status: 'unusable', reason: expect.stringContaining(reason) });
  expect(save.readBackup()).toBe(text);
  expect(store.getItem('k')).toBe(text);
});

test('a full or blocked storage is reported, not thrown', () => {
  const save = manager();
  save.enable();
  store.setItem = () => {
    throw new Error('full');
  };
  expect(save.flush()).toBe(false);
});
