import { Registry } from './registry';

export interface ItemDef {
  name: string;
  /** Used after a number: "15 copper nuggets". */
  plural: string;
  color: string;
}

export const ITEM_DEFS: Record<string, ItemDef> = {
  nugget: { name: 'Copper Nugget', plural: 'copper nuggets', color: '#d98a52' },
  ingot: { name: 'Copper Ingot', plural: 'copper ingots', color: '#f4c67e' },
};

export const items = new Registry('item', ITEM_DEFS);

/** "1 copper nugget", "15 copper nuggets". */
export function countOf(item: string, count: number): string {
  const { name, plural } = items.get(item);
  return `${count} ${count === 1 ? name.toLowerCase() : plural}`;
}
