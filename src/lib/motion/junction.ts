import { spreadInk } from "./ink-field";
import { CORNERS, SOAK } from "./shaders";
import { prefersCalm } from "./ticker";

/**
 * Between the first screen and the red page, the red full stop of the headline soaks through the paper while the page scrolls.
 * Without WebGL, or when the visitor prefers less motion, the two sections simply meet.
 */

/** One cell of the paper grid, in pixels. A small screen has room for finer paper. */
const cellFor = (width: number) => (width < 700 ? 5 : 7);
/** More pixels than this are not worth the work for a soft shape. */
const PIXELS = 3_200_000;

function readColor(element: Element, name: string): [number, number, number] {
  const probe = document.createElement("span");
  probe.style.color = `var(${name})`;
  element.append(probe);
  const [r = 0, g = 0, b = 0] = getComputedStyle(probe).color.match(/[\d.]+/g)?.map(Number) ?? [];
  probe.remove();
  return [r / 255, g / 255, b / 255];
}

export class Junction {
  private readonly gl: WebGL2RenderingContext | null = null;
  private readonly program: WebGLProgram | null = null;
  private readonly stop = new AbortController();
  private readonly sizeWatcher = new ResizeObserver(() => this.later(true));
  private readonly themeWatcher = new MutationObserver(() => this.later(false));
  private readonly sightWatcher: IntersectionObserver;
  private inSight = false;
  private stale = true;
  private frame = 0;
  private shown = -1;

  constructor(
    private readonly root: HTMLElement,
    private readonly canvas: HTMLCanvasElement,
  ) {
    this.sightWatcher = new IntersectionObserver(([entry]) => {
      this.inSight = entry.isIntersecting;
      if (this.inSight) this.later(false);
    }, { rootMargin: "20% 0px" });
    if (prefersCalm()) return;
    this.gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    this.program = this.gl && this.build(this.gl);
    if (!this.gl || !this.program) return;
    root.dataset.live = "";
    this.sizeWatcher.observe(root);
    if (root.previousElementSibling) this.sizeWatcher.observe(root.previousElementSibling);
    this.themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    this.sightWatcher.observe(canvas);
    addEventListener("scroll", () => this.inSight && this.later(false), { passive: true, signal: this.stop.signal });
    // The headline says when its full stop has found its place.
    addEventListener("ink-source", () => this.later(true), { signal: this.stop.signal });
  }

  private build(gl: WebGL2RenderingContext): WebGLProgram | null {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, SOAK]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    return program;
  }

  private later(measure: boolean) {
    this.stale ||= measure;
    this.shown = -1;
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      if (this.stale) this.measure();
      this.draw();
    });
  }

  private uniform(name: string) {
    return this.gl && this.program ? this.gl.getUniformLocation(this.program, name) : null;
  }

  private measure() {
    const { gl, canvas, root } = this;
    if (!gl) return;
    // The ink starts in the headline, so the drawing reaches up to the top of the page.
    const rise = Math.round(root.getBoundingClientRect().top + scrollY);
    canvas.style.top = `${-rise}px`;
    canvas.style.height = `${rise + root.offsetHeight}px`;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    this.stale = false;
    const scale = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(PIXELS / (box.width * box.height)));
    canvas.width = Math.round(box.width * scale);
    canvas.height = Math.round(box.height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(this.uniform("size"), canvas.width, canvas.height);
    gl.uniform1f(this.uniform("scale"), scale);
    this.soakFrom(gl, box);
  }

  /** Finds the red full stop and lets the ink start there. */
  private soakFrom(gl: WebGL2RenderingContext, box: DOMRect) {
    const spot = document.querySelector("[data-ink-source]")?.getBoundingClientRect();
    const source = spot ? { x: spot.left + spot.width / 2 - box.left, y: spot.top + spot.height / 2 - box.top } : { x: box.width * 0.6, y: 0 };
    const cell = cellFor(box.width);
    const field = spreadInk(Math.ceil(box.width / cell), Math.ceil(box.height / cell), { x: source.x / cell, y: source.y / cell });
    gl.uniform2f(this.uniform("source"), source.x, source.y);
    gl.uniform1f(this.uniform("pace"), field.pace / cell);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, field.columns, field.rows, 0, gl.RED, gl.FLOAT, field.times);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
  }

  /** 0 at the top of the page and until the junction comes into view, 1 when its lower edge does. */
  private progress(): number {
    const box = this.root.getBoundingClientRect();
    const end = box.bottom + scrollY - innerHeight;
    // On a phone the introduction stands right below the full stop. There the ink waits until it has been read.
    const start = Math.max(0, end - box.height * (innerWidth < 700 ? 0.5 : 1));
    return Math.min(1.35, Math.max(0, (scrollY - start) / Math.max(1, end - start)));
  }

  private draw() {
    const { gl } = this;
    if (!gl) return;
    const progress = this.progress();
    if (progress === this.shown) return;
    this.shown = progress;
    gl.uniform1f(this.uniform("progress"), progress);
    gl.uniform3f(this.uniform("color"), ...readColor(this.root, "--red-page"));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (progress > 0) gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy() {
    this.stop.abort();
    this.sizeWatcher.disconnect();
    this.themeWatcher.disconnect();
    this.sightWatcher.disconnect();
    cancelAnimationFrame(this.frame);
    delete this.root.dataset.live;
  }
}
