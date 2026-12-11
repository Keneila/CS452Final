/* CYCLE LENGTH: use the sign-up answer and ignore logs. (How the app worked originally.)

   Input:  { start (from startingPoint), gaps: [{ from, to, days }], settings }
   Output: { days, source: 'answers' | 'logs', cycles: number[] used, details: [{ from, to, days }] used, irregular: boolean } */
export function answersOnly({ start }) {
  return { days: start.cycleLength, source: 'answers', cycles: [], details: [], irregular: false };
}
