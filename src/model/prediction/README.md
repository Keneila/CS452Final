# Predictions

Everything about how the app estimates someone's cycle lives in this folder. Screens only call
`CyclePredictor`, so you can change any approach here without touching the rest of the app.

## How a prediction is made

```
sign-up answers ──► startingPoint ──┐
                                    ├─► cycleLength ──┐
logged period days ─► history.js ───┤                 ├─► CyclePredictor ─► phases, dates, countdown
                                    └─► periodLength ─┘        │
past check-ins ──────────────────────► symptoms ───────────────┼─► "You might feel" note
habits + check-ins + pain ───────────► habits ─────────────────┴─► habit tips, Profile patterns

hourly pain + period start times ─────► pain ──► PainPredictor ──► usual pain by day and hour, forecasts
```

1. **startingPoint** turns the sign-up answers into first guesses (cycle length, period length) and
   decides how much to trust them. `RULES` in `startingPoint/answerRules.js` holds the "common
   patterns for this type of answer", e.g. PCOS means trust the answer less and mark dates as rough.
2. **history.js** reads plain facts from the logs: period start days, the gaps between them,
   and how long each fully logged period lasted.
3. **cycleLength / periodLength** combine the starting point with those facts.
4. **symptoms** writes the "You might feel" note for a day.
   **sharedSymptoms** is the version for close relationships: it runs where the check-ins are and
   only its result (likely symptoms from today on, with a symptom needing repeats in 2+ cycles) is
   sent to supporters. See `src/model/sharing.js` and "What close relationships see" in ARCHITECTURE.md.
5. **habits** looks for habits that come before more or fewer symptoms. Everything is checked the
   day before AND over the past week (`settings.habits.week`). Patterns are ranked by their *likely*
   difference: the gap between "with" and "without" minus its margin of error (`likelyDifference`),
   so a big gap from a few days ranks below a steadier one, and a pattern whose margin is bigger than
   its gap isn't shown. Day-before patterns get a small bonus (`dayBeforeBonus`). What's looked at:
   - Sleep: last night; over the week, 8+ hours on most nights, steady sleep, and total hours.
   - Exercise: the day before; over the week, days exercised and total minutes.
   - Food: food groups, hidden groups (iron-rich, red meat…) and specific foods (chocolate, pizza).
     Specific foods are reported when symptoms spike after them, and replace their group when they
     explain the same symptom better.
   - Pain from the pain tracker counts as one more symptom, "Moderate or worse pain": a day with
     pain logged whose worst was 4+ out of 10. Only days with pain logged are compared, so a day
     nobody logged pain for isn't counted as pain-free (`settings.habits.pain`).
   Settings are under `settings.habits` (`sleep`, `exercise`, `food`, `pain`).
6. **pain** (`pain/hoursSinceStart.js`, used by `PainPredictor.js`) learns the usual pain from the
   optional hourly pain tracker. Periods are lined up on **when they started**, not their date: each
   entry becomes "t hours from the start", using the start hour logged with the first day's check-in
   (`startHour`). A period without a start time uses the person's usual start time (the median of
   the ones they logged); with none at all, midnight, which is the same as going by date alone.
   Because periods start at different times, a period's entry within `matchWithinHours` of t counts
   when it has none at exactly t. Entries are kept per half-hour but patterns go by the hour (an
   hour with two entries uses their average). Nobody has to log every hour: an hour with nothing
   logged is assumed to stay at the last logged level, for up to `carryForwardHours` (24) and never
   past now (`PainPredictor.timeline`). Filling in a missed hour later replaces the assumption.
   Usual hours that come only from assumed levels are marked `assumed`.
   `PainPredictor` turns the result back into calendar days and clock hours for the screens: for a
   day, hour h is t = (days from that period's start) x 24 + h - (the hour it started); a period that
   hasn't started yet uses the usual start time. Assumed hours don't count toward having enough
   logged, a day made only of assumed hours isn't shown, and "compared with usual" uses only the
   hours actually logged. On days away from a period ("any day" mode) it goes by phase and clock hour instead.
   Those days log one number, the day's worst (`peak`), which the hourly patterns don't use.
   Patterns wait for `minPeriods` (2) periods with `minHoursPerDay` hours on `minDaysPerPeriod`
   days. Settings are under `settings.pain`. Hourly pain is never shared.

`config.js` chooses one approach for each step and holds every number they use.

## Where the results appear

| Result                          | Screen                                              |
|---------------------------------|-----------------------------------------------------|
| Cycle and period length         | Ring, countdown, calendar shading, Insights > Next 7 days, Insights > Your patterns (with the last 3 cycles) |
| Rough-estimate warning          | Today, under the countdown                          |
| Symptom note                    | Today "You might feel", Calendar, Insights day "Why" |
| Habit patterns                  | Today Eat / Move / Sleep rows; Insights: "From your patterns" on each day, "What seems to help", "Worth watching", and each phase page |
| What's usually logged per phase | Insights > Your patterns > Phase by phase (`phases.js`) |
| Everything learned              | Profile, "What the app has learned"                 |
| Usual pain by hour, forecasts   | Insights > Pain > By hour, and the Log pain sheet; Insights > Pain > Month shows each day's worst |

Habit data is only used for the person's own view. Close relationships never see it.

## Trying an idea

- **Change a number** (how many cycles to learn from, the sleep threshold, how big a difference
  counts): edit `settings` in `config.js`.
- **Change an approach**: copy its file, e.g. `cycleLength/blendWithLogs.js` to
  `cycleLength/weightedRecent.js`. Keep the same input and output (described at the top of each
  file), add it to `APPROACHES`, and point the step at it in `PREDICTION_CONFIG`.
- **Go back to how the app first worked**: set `cycleLength` and `periodLength` to `answersOnly` and
  `habits` to `none`.

Then run `npm test`. `tests/prediction.test.js` checks each step; add a test for your new approach
by passing a config to `new CyclePredictor(profile, logs, habits, config, pain)`.

## Ideas to try next

- Weight recent cycles more than old ones in `cycleLength`.
- Predict ovulation from logged signs instead of `cycle length − 14`.
- Look at severity (mild, moderate, severe) instead of just whether a symptom appeared.
- Weight each day in the food week by how recent it is, instead of "any day in the week".
- Count "sleep debt" (hours short of the goal, added up) instead of a weekly total.
- Turn on `medications` in `settings.habits.use`. They're off because people take medicine because
  of symptoms, which makes the medicine look harmful.
