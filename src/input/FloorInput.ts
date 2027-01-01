import Phaser from 'phaser';
import { inBounds, type Point } from '../core/grid';
import { pieceAt } from '../sim/behaviours/footprint';
import type { Command } from '../sim/commands';
import type { Floor } from '../sim/state';

export interface FloorInputHost {
  floor(): { id: string; floor: Floor };
  /** The kind of piece that a click places. */
  selectedKind(): string;
  tileAt(screenX: number, screenY: number): Point;
  execute(command: Command): void;
}

/** Turns mouse actions on the floor into commands. */
export class FloorInput {
  /** The tile under the mouse, or null when it's off the floor. */
  hover: Point | null = null;

  constructor(scene: Phaser.Scene, host: FloorInputHost) {
    scene.input.mouse?.disableContextMenu();
    const update = (pointer: Phaser.Input.Pointer) => {
      const tile = host.tileAt(pointer.x, pointer.y);
      this.hover = inBounds(host.floor().floor.size, tile.x, tile.y) ? tile : null;
    };
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, update);
    scene.input.on(Phaser.Input.Events.GAME_OUT, () => (this.hover = null));
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      update(pointer);
      if (!this.hover) return;
      const { id, floor } = host.floor();
      if (pointer.rightButtonDown()) {
        const piece = pieceAt(floor, this.hover.x, this.hover.y);
        if (piece) host.execute({ type: 'pickUp', floor: id, pieces: [piece.id] });
      } else if (pointer.leftButtonDown()) {
        host.execute({ type: 'place', floor: id, kind: host.selectedKind(), ...this.hover, rotation: 0 });
      }
    });
  }
}
