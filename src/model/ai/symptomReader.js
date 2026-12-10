/* Simulated "AI" that reads a free-text check-in note and lists the symptoms and moods it finds.
   It is keyword matching for now; a real model could replace readSymptoms() with the same output shape:
   [{ name: 'Cramps', level: 'Severe' | 'Moderate' | 'Mild' | null }, { name: 'Moody', mood: true }] */

/** Symptoms that get a pain level. */
export const PAINFUL = ['Cramps', 'Headache', 'Back pain', 'Breast tenderness'];

const SYM_MAP = [['cramp', 'Cramps'], ['headache', 'Headache'], ['migraine', 'Headache'], ['bloat', 'Bloating'], ['crav', 'Cravings'], ['breast', 'Breast tenderness'], ['back', 'Back pain'], ['acne', 'Acne'], ['breakout', 'Acne'], ['pimple', 'Acne'], ['nause', 'Nausea'], ['tired', 'Fatigue'], ['exhaust', 'Fatigue'], ['fatigue', 'Fatigue'], ['dizz', 'Dizziness']];
const MOOD_MAP = [['moody', 'Moody'], ['mood swing', 'Moody'], ['irritab', 'Irritable'], ['cranky', 'Irritable'], ['annoyed', 'Irritable'], ['anxious', 'Anxious'], ['anxiety', 'Anxious'], ['nervous', 'Anxious'], ['sad', 'Sad'], ['down', 'Sad'], ['cry', 'Sad'], ['happy', 'Happy'], ['good mood', 'Happy'], ['calm', 'Calm'], ['stress', 'Stressed'], ['emotional', 'Sensitive'], ['sensitive', 'Sensitive']];

/** Looks just before a keyword for words like "really bad" or "mild". */
function levelNear(t, i) {
  const w = t.slice(Math.max(0, i - 18), i).split(/,|\band\b/).pop();
  if (/really bad|severe|terrible|awful|worst|unbearable|horrible|killing/.test(w)) return 'Severe';
  if (/bad|moderate|pretty|strong/.test(w)) return 'Moderate';
  if (/mild|slight|little|light|small/.test(w)) return 'Mild';
  return null;
}

/** @param {string} text the check-in note
    @param {string[]} custom the person's usual symptoms from sign-up (their own wording is matched too) */
export function readSymptoms(text, custom) {
  const t = (text || '').toLowerCase(), out = [], seen = {};
  (custom || []).forEach((c) => {
    const known = SYM_MAP.some((m) => m[1] === c) || c === 'Mood changes';
    const i = t.indexOf(c.toLowerCase());
    if (!known && i > -1 && !seen[c]) { seen[c] = 1; out.push({ name: c, level: null }); }
  });
  SYM_MAP.forEach((m) => {
    const i = t.indexOf(m[0]);
    if (i < 0 || seen[m[1]]) return;
    seen[m[1]] = 1;
    out.push({ name: m[1], level: PAINFUL.indexOf(m[1]) > -1 ? levelNear(t, i) : null });
  });
  MOOD_MAP.forEach((m) => { if (t.indexOf(m[0]) > -1 && !seen[m[1]]) { seen[m[1]] = 1; out.push({ name: m[1], mood: true }); } });
  return out;
}

/** "Cramps · severe" */
export function symptomLabel(s) { return s.name + (s.level ? ' · ' + s.level.toLowerCase() : ''); }
