/* PREDICTION CONFIG: the one place to choose how predictions are made.

   Each question below is answered by one small file. To try a different approach:
     1. Copy the file you want to change (e.g. cycleLength/blendWithLogs.js -> cycleLength/myIdea.js).
     2. Edit the copy. Keep the same inputs and output shape (described at the top of each file).
     3. Import it here and point the question at it.
   Nothing outside src/model/prediction needs to change. Run `npm test` afterwards. */
import { answerRules } from './startingPoint/answerRules.js';
import { answersOnly as cycleFromAnswers } from './cycleLength/answersOnly.js';
import { blendWithLogs as cycleBlend } from './cycleLength/blendWithLogs.js';
import { answersOnly as periodFromAnswers } from './periodLength/answersOnly.js';
import { blendWithLogs as periodBlend } from './periodLength/blendWithLogs.js';
import { nearbyCycleDays } from './symptoms/nearbyCycleDays.js';
import { repeatedInCycles } from './sharedSymptoms/repeatedInCycles.js';
import { compareDays } from './habits/compareDays.js';
import { none as noHabits } from './habits/none.js';
import { hoursSinceStart } from './pain/hoursSinceStart.js';

// Every approach, so you can switch by changing one name below.
export const APPROACHES = {
  startingPoint: { answerRules },
  cycleLength: { answersOnly: cycleFromAnswers, blendWithLogs: cycleBlend },
  periodLength: { answersOnly: periodFromAnswers, blendWithLogs: periodBlend },
  symptoms: { nearbyCycleDays },
  sharedSymptoms: { repeatedInCycles },
  habits: { compareDays, none: noHabits },
  pain: { hoursSinceStart }
};

export const PREDICTION_CONFIG = {
  // Starting point from the sign-up answers (before anything is logged).
  startingPoint: answerRules,
  // Average cycle length: from answers only, or answers refined by logged period starts.
  cycleLength: cycleBlend,
  // Period length: from answers only, or answers refined by logged period days.
  periodLength: periodBlend,
  // The "You might feel" note.
  symptoms: nearbyCycleDays,
  // The "might feel" estimate sent to close relationships (they never see check-ins themselves).
  sharedSymptoms: repeatedInCycles,
  // Patterns between daily habits and the next day's symptoms.
  habits: compareDays,
  // Usual pain by hour around a period, lined up on when each period started (PainPredictor.js).
  pain: hoursSinceStart,

  settings: {
    // ----- Cycle and period length -----
    trustAnswers: 3,          // the answers count as this many logged cycles when blending (rules can lower it)
    recentCycles: 6,          // learn from at most this many of the latest cycles
    shortestGap: 15,          // gaps between period starts shorter than this are ignored (likely spotting)
    longGapFactor: 1.6,       // gaps longer than this x the usual length are ignored (likely a period wasn't logged)
    irregularDays: 7,         // cycles varying more than this (standard deviation, days) are marked as rough estimates
    minCycleLength: 18, maxCycleLength: 60,
    minPeriodLength: 1, maxPeriodLength: 10,

    // ----- "You might feel" -----
    nearDays: 2,              // past check-ins within this many cycle days count as "around this day"
    wrapAround: true,         // treat day 28 and day 1 as neighbors

    // ----- What close relationships see (model/sharing.js) -----
    shared: {
      minCycles: 2,           // a logged symptom is shared only if it came up around that cycle day in this many different cycles
      daysAhead: 60           // estimates are sent for today and this many days minus one after it; never for past days
    },

    // ----- Habit patterns -----
    habits: {
      lagDays: 1,             // compare habits on one day with symptoms this many days later
      goodSleepHours: 8,      // "nights with 8+ hours of sleep"
      minDays: 4,             // need at least this many days with AND without a habit
      minSymptomDays: 3,      // only study symptoms logged at least this many times
      // Patterns are ranked by how big the difference likely is, not how big it looks: the gap between
      // "with" and "without", minus its margin of error (see likelyDifference in habits/compareDays.js).
      // Few days = a wide margin, so a big gap from little data can rank below a smaller, steadier one.
      confidence: 1.96,       // margin of error in standard errors (1.96 = 95% sure)
      minLikely: 0,           // only show patterns whose likely difference is above this (0 = some real difference)
      maxShown: 5,            // patterns listed on Profile
      // Everything is checked the day before AND over the past week.
      week: {
        windowDays: 7,        // how many days before a check-in count as "the past week"
        minLoggedDays: 3      // only use the week when at least this many of those days were logged
      },
      dayBeforeBonus: 0.05,   // a day-before pattern ranks as if its likely difference were 5 points bigger
                              // (a tie-breaker: "the day before" is easier to act on than "over the week")
      extraSymptomBonus: 0.05,// Insights: a habit linked to several symptoms ranks 5 points higher for each extra one
      sleep: {
        weekly: true,         // look at the past week, not just last night
        mostNightsShare: 0.7, // "8+ hours on most nights" = at least this share of logged nights
        steadyWithinHours: 1, // "steady sleep" = nightly hours vary by no more than this (standard deviation)
        weeklyHours: 56       // "total over the week" target (8 hours x 7); unlogged nights count as the average
      },
      exercise: {
        weekly: true,         // look at the past week, not just the day before
        activeDays: 3,        // "exercising on 3+ days" in the week
        weeklyMinutes: 150    // "total over the week" target (the common 150 minutes/week guideline)
      },
      food: {
        hiddenGroups: true,   // also look at hidden groups (iron-rich, red meat...; see INSIGHT_GROUP_WORDS in ai/foodReader.js)
        specificFoods: true,  // look at specific foods (chocolate, turkey sandwich), not just food groups
        minItemDays: 2,       // a specific food must be eaten on at least this many days to be studied
                              // (minDays still applies to the check-in days compared)
        specificFoodEffects: ['hurts'] // report specific foods when symptoms spike after them; add 'helps' to show both
      },
      // Pain from the pain tracker counts like a symptom: a day with pain at or above `level` (its worst
      // logged that day, hourly or the daily worst) is a day "with" it. Only days with pain logged are
      // compared, so a day nobody logged pain for doesn't count as a pain-free day.
      pain: { use: true, level: 4, name: 'Moderate or worse pain' },
      // Medications are off by default: people take them *because* of symptoms, which makes them look harmful.
      use: { sleep: true, exercise: true, food: true, medications: false }
    },

    // ----- Hourly pain tracker (PainPredictor.js, pain/hoursSinceStart.js) -----
    pain: {
      daysBefore: 2,          // "nearby days": this many days before a period...
      daysAfter: 2,           // ...and this many after it ends. Also where the tracker is offered in "period" mode
      minPeriods: 2,          // patterns show once this many periods count, and a day's pattern needs that many periods too
      minDaysPerPeriod: 2,    // a period counts when at least this many of its days...
      minHoursPerDay: 3,      // ...have at least this many hours logged (hours assumed from the last entry don't count)
      recentPeriods: 6,       // learn from at most this many of the latest periods
      minSamples: 2,          // an hour's usual level needs this many logged values (from different periods)
      matchWithinHours: 1,    // periods start at different times: a period's entry this many hours either side still counts
      carryForwardHours: 24,  // an hour with nothing logged is assumed to stay at the last logged level, for up to this many hours
      minKnownHours: 6,       // skip a day whose pattern would know fewer hours than this
      defaultStartHour: 0,    // start time for periods when none was ever logged (0 = midnight, i.e. by date alone)
      mild: 3,                // "mild" = 3 or less (0 none, 3 mild, 6 moderate, 9 severe)
      sameWithin: 1.5,        // compareDay: within this many points of usual on average counts as "usual"
      forecastDays: 7         // forecast() looks this many days ahead by default
    }
  }
};
