"use client";

import { useEffect, useState } from "react";
import { screenFaces, screenFont } from "@/lib/export/screen-faces";
import { PAGE, STYLES, type StyleId } from "@/lib/export/styles";
import { typeset, type SetPage } from "@/lib/export/typeset";
import type { Sheet } from "@/lib/sheet/types";

interface Props {
  sheet: Sheet;
  styleId: StyleId;
  onPages: (count: number) => void;
}

/** The finished résumé, page by page, with the same fonts and line breaks as the PDF. */
export function CleanCopy({ sheet, styleId, onPages }: Props) {
  const [set, setSet] = useState<{ id: StyleId; pages: SetPage[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    screenFaces(STYLES[styleId]).then(
      (faces) => {
        if (!live) return;
        const pages = typeset(sheet, STYLES[styleId], faces);
        setSet({ id: styleId, pages });
        setFailed(false);
        onPages(pages.length);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [sheet, styleId, onPages]);

  if (failed) return <p className="clean-failed">The fonts for this page did not load. Check your connection and open this view again.</p>;
  if (!set) return <div className="print-page" aria-hidden="true" />;
  const style = STYLES[set.id];
  return (
    <>
      {set.pages.map((page, index) => (
        <svg key={index} className="print-page" viewBox={`0 0 ${PAGE.width} ${PAGE.height}`} aria-label={`Page ${index + 1} of ${set.pages.length}`} role="group">
          {page.rules.map((rule) => (
            <path key={rule.y} d={`M${rule.x} ${rule.y}h${rule.width}`} stroke="currentColor" strokeWidth="0.7" />
          ))}
          {page.bullets.map((bullet) => (
            <text key={bullet.y} x={bullet.x} y={bullet.y} fontSize={style.size} fontFamily={screenFont(style.files.regular)} aria-hidden="true">
              •
            </text>
          ))}
          {page.lines.map((line) => (
            <text key={`${line.block}-${line.from}`} x={line.x} y={line.y} fontSize={line.size} fontFamily={screenFont(style.files[line.face])}>
              {line.text}
            </text>
          ))}
        </svg>
      ))}
    </>
  );
}
