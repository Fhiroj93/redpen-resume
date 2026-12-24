import { readFileSync } from "node:fs";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { ImageResponse } from "next/og";
import { drawCut, drawFix, drawStop } from "@/lib/marks/letters";
import { seeded } from "@/lib/marks/random";
import { outline } from "@/lib/marks/stroke";

export const alt = "The words “Responsible for fixing your résumé”, corrected with a red pencil to “Fix your résumé.”";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LINES = ["Responsible", "for fixing", "your", "résumé"];
const SIZE = 152;
const LEFT = 48;
const FIRST_BASELINE = 164;
const LINE_HEIGHT = SIZE * 0.88;

// Read when the file loads, so that the picture is made once during the build and not for every visitor.
const black = readFileSync(join(process.cwd(), "public/fonts/schibsted-black.ttf"));
const bold = readFileSync(join(process.cwd(), "public/fonts/schibsted-bold.ttf"));

/** The headline of the site with the same strokes, drawn once by the server. */
export default function OpengraphImage() {
  const face = fontkit.create(black);
  const scale = SIZE / face.unitsPerEm;
  const spacing = SIZE * -0.05;

  const lines = LINES.map((text, index) => {
    const baseline = FIRST_BASELINE + index * LINE_HEIGHT;
    let x = LEFT;
    const letters = face.layout(text).glyphs.map((glyph: { path: { toSVG: () => string }; advanceWidth: number }) => {
      const letter = { x, d: glyph.path.toSVG() };
      x += glyph.advanceWidth * scale + spacing;
      return letter;
    });
    return { baseline, letters, right: x - spacing };
  });

  const height = face.xHeight * scale;
  const cut = (index: number) => {
    const { baseline, right } = lines[index];
    const y = baseline - height * 0.53;
    return drawCut({ x: LEFT - SIZE * 0.05, y: y + SIZE * 0.016 }, { x: right + SIZE * 0.05, y: y - SIZE * 0.02 }, SIZE * 0.092, seeded(`cut-${index}`));
  };
  const strokes = [
    cut(0),
    cut(1),
    ...drawFix({ x: lines[1].right + SIZE * 0.24, y: lines[1].baseline + SIZE * 0.03 }, SIZE * 0.98, seeded("fix")),
    drawStop({ x: lines[3].right + SIZE * 0.13, y: lines[3].baseline - SIZE * 0.1 }, SIZE * 0.105, seeded("stop")),
  ];

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#fbfbf8", color: "#26282d", fontFamily: "Schibsted" }}>
      <svg width={size.width} height={size.height} viewBox={`0 0 ${size.width} ${size.height}`} style={{ position: "absolute", left: 0, top: 0 }}>
        {lines.flatMap(({ baseline, letters }, line) =>
          letters.map(({ x, d }: { x: number; d: string }, index: number) => <path key={`${line}-${index}`} d={d} fill={line < 2 ? "#b5b6b8" : "#26282d"} transform={`translate(${x} ${baseline}) scale(${scale} ${-scale})`} />),
        )}
        {strokes.map((stroke, index) => (
          <path key={index} d={outline(stroke)} fill="#d3221a" />
        ))}
      </svg>
      <div style={{ position: "absolute", right: 56, bottom: 52, width: 440, display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 40, letterSpacing: "-0.03em" }}>Redpen</div>
        <div style={{ marginTop: 8, fontSize: 29, lineHeight: 1.35 }}>A strict editor for your résumé. Free, and your file stays on your device.</div>
      </div>
    </div>,
    { ...size, fonts: [{ name: "Schibsted", data: bold, weight: 700 }] },
  );
}
