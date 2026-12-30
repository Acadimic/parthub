/** Options that name a place in the list ("both of the above") only make sense in the written order. */
const POSITIONAL = /\b(above|below|both|neither|either|all of|none of)\b/i;

export const canShuffleOptions = (texts: string[]): boolean => !texts.some((text) => POSITIONAL.test(text));

/** A small seeded generator (mulberry32), so one question always shuffles the same way. */
const seededRandom = (seed: string) => {
  let state = 0;
  for (let index = 0; index < seed.length; index += 1) state = (Math.imul(state, 31) + seed.charCodeAt(index)) | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * The order a question's options are shown in: their stored indexes, shuffled by the question's id.
 * Writers tend to put the right answer first, and a learner must not be able to learn that.
 */
export const optionOrder = (count: number, seed: string): number[] => {
  const order = Array.from({ length: count }, (_unused, index) => index);
  const random = seededRandom(seed);
  for (let index = count - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  return order;
};
