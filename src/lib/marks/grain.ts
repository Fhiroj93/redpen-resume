import { seeded } from "./random";

/**
 * A red pencil never covers the paper completely: the lead skips the small valleys between the fibres.
 * This draws one small tile of that texture, which then fills every stroke. It is made once and costs nothing while drawing.
 */
export const GRAIN_SIZE = 128;

export function drawGrain(color: string, scale: number, strength = 0.5): string {
  const size = Math.round(GRAIN_SIZE * scale);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return "";
  context.fillStyle = color;
  context.fillRect(0, 0, size, size);
  const image = context.getImageData(0, 0, size, size);
  const random = seeded("paper");

  // Fibres are longer than they are wide, so the noise is stretched. It wraps around, or the tiles would show.
  const cell = 1.15 * scale;
  const columns = Math.round(size / (cell * 1.7));
  const rows = Math.round(size / cell);
  const grid = Float32Array.from({ length: columns * rows }, () => random.next());
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const valleyAt = (x: number, y: number) => {
    const gx = (x / size) * columns;
    const gy = (y / size) * rows;
    const [x0, y0] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [smooth(gx - x0), smooth(gy - y0)];
    const at = (cx: number, cy: number) => grid[(cy % rows) * columns + (cx % columns)];
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const valley = Math.max(0, (valleyAt(x, y) - 0.56) / 0.44);
      image.data[(y * size + x) * 4 + 3] = 255 * (1 - strength * smooth(Math.min(1, valley * 1.5)) - 0.05 * random.next());
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
