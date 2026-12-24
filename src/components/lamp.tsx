"use client";

import { useRef } from "react";
import { swingLight } from "@/lib/motion/light";
import { useTheme } from "@/lib/theme";

/** The theme switch: a desk lamp. Turning it swings the light over the page. */
export function Lamp() {
  const { theme, setTheme } = useTheme();
  const button = useRef<HTMLButtonElement>(null);
  const next = theme === "dark" ? "light" : "dark";

  function toggle() {
    const box = button.current?.getBoundingClientRect();
    const mouth = box ? { x: box.left + box.width * 0.42, y: box.top + box.height * 0.66 } : { x: innerWidth, y: 0 };
    document.documentElement.dataset.lamp = next;
    void setTheme(next, () => swingLight(next, mouth)).finally(() => {
      // The attribute only changes how the old and the new picture lie on top of each other.
      setTimeout(() => delete document.documentElement.dataset.lamp, 900);
    });
  }

  return (
    <button ref={button} type="button" className="lamp" onClick={toggle} aria-label={`Switch to the ${next} theme`} suppressHydrationWarning>
      <svg viewBox="0 0 112 104" width="112" height="104" aria-hidden="true">
        <g stroke="var(--lamp-arm)" strokeWidth="3" fill="none">
          <path d="M72 18 L118 -14" />
          <path d="M78 26 L124 -6" />
        </g>
        <g className="lamp-head">
          <rect x="67" y="22" width="14" height="13" rx="2" fill="var(--lamp-arm)" />
          <path d="M64 33C61 46 48 53 45 71H103C100 53 87 46 84 33Z" fill="var(--lamp-shade)" />
          <path d="M64 33C61 46 48 53 45 71H54C57 54 67 46 69 33Z" fill="var(--lamp-light)" />
          <path d="M84 33C87 46 100 53 103 71H92C90 55 80 46 79 33Z" fill="var(--lamp-dark)" />
          <circle cx="74" cy="74" r="8.5" fill="var(--lamp-bulb)" />
          <ellipse cx="74" cy="71" rx="29" ry="5.5" fill="var(--lamp-inside)" />
          <path d="M66 72a8.5 8.5 0 0 0 16 0" fill="var(--lamp-bulb)" />
          <circle cx="74" cy="22" r="5.5" fill="var(--lamp-arm)" />
        </g>
      </svg>
    </button>
  );
}
