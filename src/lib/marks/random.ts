/** Random numbers that are the same every time for the same name, so a mark keeps its shape when the page moves. */
export interface Random {
  /** 0 to 1. */
  next(): number;
  between(low: number, high: number): number;
}

export function seeded(name: string): Random {
  // FNV-1a turns the name into a number, mulberry32 turns the number into a sequence.
  let state = 2166136261;
  for (let index = 0; index < name.length; index++) state = Math.imul(state ^ name.charCodeAt(index), 16777619);
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  return { next, between: (low, high) => low + (high - low) * next() };
}
