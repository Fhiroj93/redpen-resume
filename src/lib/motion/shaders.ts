/** The small program for the graphics card that decides for every pixel whether the ink has arrived there yet. */

export const CORNERS = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

const NOISE = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

/** Ink soaking through paper. "field" holds the time at which the ink arrives. */
export const SOAK = `#version 300 es
precision highp float;
uniform sampler2D field;
uniform vec2 size;
uniform float scale;
uniform float progress;
uniform vec3 color;
uniform vec2 source;
uniform float pace;
out vec4 result;
${NOISE}
void main() {
  vec2 at = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 page = at / scale;
  float time = texture(field, at / size).r;
  // The grid is too coarse for a small drop, so near the full stop the drop is simply round.
  float away = distance(page, source);
  time = mix(away * pace, time, smoothstep(12.0, 90.0, away));
  // Hair-thin fibres that suck the ink a little ahead of the edge.
  float fibre = noise(vec2(page.x * 0.16 + noise(page * 0.05) * 5.0, page.y * 0.75)) - 0.5;
  float cross = noise(vec2(page.x * 0.8, page.y * 0.14 + noise(page * 0.04 + 7.0) * 5.0)) - 0.5;
  float grain = noise(page * 0.9) - 0.5;
  time += (max(fibre, cross) * 0.022 + grain * 0.006) * smoothstep(0.0, 0.05, progress);
  float edge = progress - time;
  float wet = smoothstep(-0.0012, 0.0016, edge);
  // Ahead of the ink the paper is only damp. Pigment collects just behind the edge.
  float damp = smoothstep(-0.016, 0.0, edge) * 0.2;
  float rim = smoothstep(0.022, 0.002, edge) * wet;
  vec3 ink = color * (1.0 - rim * 0.2);
  float cover = max(wet, damp);
  result = vec4(ink * cover, cover);
}`;
