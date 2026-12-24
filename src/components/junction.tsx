"use client";

import { useEffect, useRef } from "react";
import { Junction as Engine } from "@/lib/motion/junction";

/** Empty space in which the red ink takes over from the paper. See lib/motion/junction.ts */
export function Junction() {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!root.current || !canvas.current) return;
    const engine = new Engine(root.current, canvas.current);
    return () => engine.destroy();
  }, []);

  return (
    <div ref={root} className="junction" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
