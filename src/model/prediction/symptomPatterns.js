/* When in the cycle each known symptom tends to show up, based on cycle research.
   Stages: p1 = period days 1-2, p2 = rest of period, fol = follicular, ov = ovulation window,
   early = early luteal, late = last week before a period. */

export const SYMPTOM_STAGES = {
  Cramps: ['p1', 'p2', 'late'],
  'Back pain': ['p1'],
  Fatigue: ['p1', 'late'],
  Headache: ['p1', 'late'],
  Bloating: ['late', 'ov'],
  Cravings: ['late'],
  'Breast tenderness': ['late'],
  'Mood changes': ['late'],
  Acne: ['late', 'p1'],
  Nausea: ['p1']
};

/** Whether a symptom is typical for a stage. Symptoms we have no research timing for are guessed
    for the days right around a period. */
export function typicallyIn(symptom, stage) {
  if (SYMPTOM_STAGES[symptom]) return SYMPTOM_STAGES[symptom].indexOf(stage) > -1;
  return stage === 'p1' || stage === 'late';
}
