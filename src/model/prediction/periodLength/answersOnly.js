/* PERIOD LENGTH: use the sign-up answer and ignore logs. (How the app worked originally.)

   Input:  { start (from startingPoint), runs: [{ start, days }], settings }
   Output: { days, source: 'answers' | 'logs', periods: number[] used } */
export function answersOnly({ start }) {
  return { days: start.periodLength, source: 'answers', periods: [] };
}
