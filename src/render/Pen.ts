import type Phaser from 'phaser';
import type { Direction, Point } from '../core/grid';

/** Draws inside one square using 0 to 1 coordinates, turned so that "up" in the drawing faces `turn`. */
export class Pen {
  constructor(
    private readonly g: Phaser.GameObjects.Graphics,
    private readonly left: number,
    private readonly top: number,
    private readonly size: number,
    private readonly turn: Direction = 0,
    private readonly alpha = 1,
  ) {}

  turned(turn: Direction): Pen {
    return new Pen(this.g, this.left, this.top, this.size, turn, this.alpha);
  }

  rect(x: number, y: number, w: number, h: number, color: string, alpha = 1): this {
    const a = this.at(x, y);
    const b = this.at(x + w, y + h);
    this.g.fillStyle(colour(color), alpha * this.alpha);
    this.g.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    return this;
  }

  circle(x: number, y: number, r: number, color: string, alpha = 1): this {
    const at = this.at(x, y);
    this.g.fillStyle(colour(color), alpha * this.alpha).fillCircle(at.x, at.y, r * this.size);
    return this;
  }

  triangle(points: [number, number, number, number, number, number], color: string, filled = true): this {
    const [a, b, c] = [this.at(points[0], points[1]), this.at(points[2], points[3]), this.at(points[4], points[5])];
    if (filled) this.g.fillStyle(colour(color), this.alpha).fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
    else this.g.lineStyle(this.size / 32, colour(color), this.alpha).strokeTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
    return this;
  }

  line(x1: number, y1: number, x2: number, y2: number, width: number, color: string): this {
    const [a, b] = [this.at(x1, y1), this.at(x2, y2)];
    this.g.lineStyle(width * this.size, colour(color), this.alpha).lineBetween(a.x, a.y, b.x, b.y);
    return this;
  }

  outline(color: string, width = 0.05): this {
    this.g.lineStyle(width * this.size, colour(color), this.alpha).strokeRect(this.left, this.top, this.size, this.size);
    return this;
  }

  private at(x: number, y: number): Point {
    let [dx, dy] = [x - 0.5, y - 0.5];
    for (let i = 0; i < this.turn; i++) [dx, dy] = [-dy, dx];
    return { x: this.left + (dx + 0.5) * this.size, y: this.top + (dy + 0.5) * this.size };
  }
}

export function colour(hex: string): number {
  return parseInt(hex.slice(1), 16);
}
