import { behavioursOf } from './behaviours';
import { helpedBy } from './behaviours/helper';
import type { Status } from './behaviours/types';
import { beltStatus, openOutputs, targetOf } from './flow';
import type { Floor, Piece } from './state';

/** What a piece is doing right now, in plain words. Used by tooltips and the icons on pieces. */
export function statusOf(floor: Floor, piece: Piece): Status {
  if (piece.memory.belt) return beltStatus(floor, piece);
  if (piece.memory.helper) {
    const gates = helpedBy(floor, piece).length;
    if (gates === 0) return { kind: 'waiting', text: 'Waiting: no gate touches its sides.' };
    return { kind: 'working', text: `Working ${gates} ${gates === 1 ? 'gate' : 'gates'}.` };
  }
  for (const { name, behaviour, settings } of behavioursOf(piece.kind)) {
    const status = behaviour.status?.(settings, piece.memory[name]);
    if (!status) continue;
    // Full but connected only means it makes more than the line can use, which needs no warning.
    const connected = openOutputs(piece).some((out) => targetOf(floor, out));
    if (status.kind === 'blocked' && connected) return { kind: 'waiting', text: 'Full: it makes more than the line ahead can take.' };
    return status;
  }
  return { kind: 'waiting', text: '' };
}
