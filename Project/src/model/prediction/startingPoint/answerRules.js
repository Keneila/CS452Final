/* STARTING POINT: what to expect from the sign-up answers alone, before anything is logged.

   Input:  profile (sign-up answers), settings
   Output: {
     cycleLength, periodLength   starting estimates in days
     cycleTrust, periodTrust     how many logged cycles/periods the answers are worth when blending
                                 (lower = logs take over sooner)
     rough                       true if estimates should be shown as rough
     reasons                     plain-language reasons from the rules that matched
   }

   RULES describe common patterns for types of answers. Add, remove or edit rules freely.
   When several match, the lowest trust wins and any "rough" makes the estimate rough. */
import { clamp } from '../../../util/dates.js';

export const RULES = [
  { when: (p) => p.unsure, cycleTrust: 1, rough: true, why: 'You weren\'t sure of your cycle length, so 28 days is a placeholder until you log periods.' },
  { when: (p) => p.periodUnsure, periodTrust: 1, rough: true, why: 'You weren\'t sure of your period length, so 5 days is a placeholder until you log periods.' },
  { when: (p) => p.pregnancy === 'Postpartum' || p.pregnancy === 'Breastfeeding', cycleTrust: 1, rough: true, why: 'Cycles often take a while to settle after pregnancy.' },
  { when: (p) => p.pregnancy === 'Perimenopause', cycleTrust: 1, rough: true, why: 'Cycles often become irregular in the years before menopause.' },
  { when: (p) => (p.diagnoses || []).indexOf('PCOS') > -1, cycleTrust: 1, rough: true, why: 'PCOS often makes cycles longer or irregular.' },
  { when: (p) => p.age === 'Under 20' || p.age === '40 or older', cycleTrust: 2, why: 'Cycles are often less regular in the first few years and again in your 40s.' }
];

export function answerRules(profile, settings) {
  const p = profile || {};
  const cycleLength = p.unsure || !p.cycleLen ? 28 : clamp(Math.round(+p.cycleLen) || 28, settings.minCycleLength, settings.maxCycleLength);
  const periodLength = p.periodUnsure || !p.periodLen ? 5 : clamp(Math.round(+p.periodLen) || 5, settings.minPeriodLength, settings.maxPeriodLength);
  const matched = RULES.filter((r) => r.when(p));
  return {
    cycleLength, periodLength,
    cycleTrust: Math.min(settings.trustAnswers, ...matched.map((r) => r.cycleTrust || Infinity)),
    periodTrust: Math.min(settings.trustAnswers, ...matched.map((r) => r.periodTrust || Infinity)),
    rough: matched.some((r) => r.rough),
    reasons: matched.map((r) => r.why)
  };
}
