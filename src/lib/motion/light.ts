import type { Point } from "../marks/stroke";
import type { Theme } from "../theme";

/**
 * Moves the edge of the light when the theme changes. The browser holds a picture of the page in both themes.
 * The light picture is cut to the shape of a beam that starts at the lamp and gets narrow or wide.
 */
export function swingLight(next: Theme, lamp: Point) {
  const [w, h] = [innerWidth, innerHeight];
  const beam = (corners: [number, number][]) => `polygon(${corners.map(([x, y]) => `${Math.round(x)}px ${Math.round(y)}px`).join(", ")})`;
  const { x, y } = lamp;
  const whole = beam([[0, 0], [w, 0], [w, h], [0, h]]);
  const wide = beam([[x - 26, y - 8], [x + 22, y + 10], [w * 1.02, h], [w * 0.2, h]]);
  const narrow = beam([[x - 12, y - 4], [x + 10, y + 4], [w * 0.94, h], [w * 0.62, h]]);
  const gone = beam([[x - 1, y], [x + 1, y], [w * 0.8, h], [w * 0.8, h]]);
  const frames = [whole, wide, narrow, gone];
  document.documentElement.animate(
    { clipPath: next === "dark" ? frames : frames.reverse(), offset: next === "dark" ? [0, 0.42, 0.78, 1] : [0, 0.22, 0.58, 1] },
    { duration: 720, easing: "cubic-bezier(0.6, 0, 0.25, 1)", fill: "both", pseudoElement: next === "dark" ? "::view-transition-old(root)" : "::view-transition-new(root)" },
  );
}
