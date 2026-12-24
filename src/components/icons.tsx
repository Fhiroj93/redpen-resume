/** Small signs drawn with the same round, slightly bent line. */

const PATHS = {
  undo: "M9 4.5 4.6 9 9 13.3M5 8.9c5.2-.7 9.9.6 10.5 6.4",
  redo: "M11 4.5 15.4 9 11 13.3M15 8.9c-5.2-.7-9.9.6-10.5 6.4",
  up: "M10 16.2C10.2 12 9.9 8 10 4.2M5.3 8.7 10 3.9l4.6 4.9",
  down: "M10 3.8c-.2 4.2.1 8.2 0 12M5.3 11.3l4.7 4.8 4.6-4.9",
  left: "M12.6 4.4 7 10l5.7 5.5",
  right: "M7.4 4.4 13 10l-5.7 5.5",
  close: "M5 5.2c3.3 3.2 6.6 6.3 9.9 9.7M14.9 5C11.7 8.3 8.4 11.6 5.1 15",
  download: "M10 3.4c-.1 3.3.1 6.5 0 9.3M5.8 8.8l4.2 4.3 4.1-4.4M4 16.6c4-.3 8-.2 12-.1",
  copy: "M7.2 7.1h9v9.3h-9zM12.8 4H3.9v9.3",
  tick: "M4.2 10.8 8.4 15 16 4.7",
} as const;

export function Icon({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
