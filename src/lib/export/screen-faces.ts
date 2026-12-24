import type { FaceName, PrintStyle } from "./styles";
import type { Faces } from "./typeset";

/**
 * Measures words in the browser with the same font files that go into the PDF.
 * So the clean copy on the screen has the same lines and the same pages as the file people download.
 */
const PROBE = 200;
const loaded = new Map<string, Promise<void>>();

export const screenFont = (file: string) => `redpen-${file.replace(".ttf", "")}`;

function loadFont(file: string): Promise<void> {
  let promise = loaded.get(file);
  if (!promise) {
    const face = new FontFace(screenFont(file), `url(/fonts/${file})`);
    promise = face.load().then((ready) => void document.fonts.add(ready));
    promise.catch(() => loaded.delete(file));
    loaded.set(file, promise);
  }
  return promise;
}

export async function screenFaces(style: PrintStyle): Promise<Faces> {
  await Promise.all([...new Set(Object.values(style.files))].map(loadFont));
  const context = document.createElement("canvas").getContext("2d");
  if (!context) throw new Error("This browser cannot measure text.");
  // The PDF sets every letter at its plain width.
  context.fontKerning = "none";
  const face = (name: FaceName) => ({
    width(text: string, size: number) {
      context.font = `${PROBE}px "${screenFont(style.files[name])}"`;
      return (context.measureText(text).width * size) / PROBE;
    },
  });
  return { regular: face("regular"), bold: face("bold"), display: face("display") };
}
