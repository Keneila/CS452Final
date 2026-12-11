/* Daily check-in sheet. */
import { esc, svg, I, chip, dv, sheetFrame } from './components.js';
import { symptomLabel } from '../model/ai/symptomReader.js';
import { hourLabel } from '../model/pain.js';
import { painLevels } from './PainView.js';

/** What the AI understood from the note. vm = { text, items (from readSymptoms), removed } */
export function aiBoxView(vm) {
  if (!vm.text.trim()) return '<p class="small muted">' + svg(I.spark, 14, 'var(--pri)', 2) + ' AI will list what it understood here so you can check it.</p>';
  const items = vm.items;
  if (!items.length) return '<div class="aibox"><p class="small"><b>AI didn\'t find any symptoms it knows.</b> That\'s okay. Your note is still saved as you wrote it.</p></div>';
  const severe = items.some((i) => i.level === 'Severe' && vm.removed.indexOf(i.name) < 0);
  return '<div class="aibox"><p class="small"><b>' + svg(I.spark, 14, 'var(--pri)', 2) + ' AI understood:</b></p><div class="chips" style="gap:6px">' +
    items.map((i) => { const off = vm.removed.indexOf(i.name) > -1; return '<button type="button" class="aichip' + (i.mood ? ' mood' : '') + (off ? ' off' : '') + '" data-act="aiChip" ' + dv(i.name) + ' aria-pressed="' + !off + '" aria-label="' + esc(symptomLabel(i)) + (off ? ', removed. Tap to add back' : '. Tap to remove') + '">' + esc(symptomLabel(i)) + (off ? '' : svg(I.close, 14, 'var(--on-pri)', 2.4)) + '</button>'; }).join('') +
    '</div><p class="small muted">Tap a chip to remove it if AI got it wrong. AI can make mistakes.</p>' + (severe ? '<p class="warn" role="note">Severe pain that keeps you from normal activities is worth talking to a doctor about.</p>' : '') + '</div>';
}

/** vm = { sheet, isToday, dayLong, dayShort, usual: string[], aiBox: aiBoxView vm, asksStart: bool (first period day, pain tracker on),
 *        asksPeak: bool (pain tracker on any day, and this isn't a day logged by the hour) } */
export function CheckinSheetView(vm) {
  const sh = vm.sheet, when = vm.isToday ? 'today' : 'on ' + vm.dayShort;
  let b = '<div class="qblock"><p class="q">' + (vm.isToday ? 'Are you on your period today?' : 'Were you on your period ' + when + '?') + '</p><div class="tiles cols-2">' + ['Yes', 'No'].map((o) => chip(sh.period === o, 'ciPeriod', dv(o), o, 'tile')).join('') + '</div></div>';
  if (sh.period === 'Yes') {
    b += '<div class="qblock"><p class="q">How heavy ' + (vm.isToday ? 'is' : 'was') + ' your flow?</p><div class="tiles cols-4">' + ['Spotting', 'Light', 'Medium', 'Heavy'].map((o) => chip(sh.flow === o, 'ciFlow', dv(o), o, 'tile')).join('') + '</div><p class="small muted">Spotting is a few drops. Heavy means changing a pad or tampon every couple of hours.</p></div>';
    if (vm.asksStart) {
      b += '<div class="qblock"><label class="q" for="ci-start">About what time did it start? <span class="muted" style="font-weight:500">Optional</span></label><select id="ci-start" class="field" data-change="ciStart"><option value="">Not sure</option>' +
        Array.from({ length: 24 }, (_, h) => '<option value="' + h + '"' + (sh.startHour === h ? ' selected' : '') + '>Around ' + hourLabel(h) + '</option>').join('') +
        '</select><p class="small muted">Your hourly pain pattern lines up on when each period starts. If it started overnight, pick when you noticed.</p></div>';
    }
  }
  if (vm.asksPeak) {
    b += '<div class="qblock"><p class="q">What was the peak of your pain ' + when + '?</p><p class="small muted">0 is no pain, 10 is the worst you can imagine. Tap it again to clear. Private: never shared.</p>' +
      painLevels(sh.peak, 'ciPeak', 'Peak pain ' + when + ', 0 to 10') + '</div>';
  }
  if (vm.usual.length) b += '<div class="qblock"><p class="q">Any of your usual symptoms?</p><p class="small muted">From your sign-up answers. Tap any that apply.</p><div class="chips">' + vm.usual.map((u) => chip(sh.picked.indexOf(u) > -1, 'ciUsual', dv(u), esc(u))).join('') + '</div></div>';
  b += '<div class="qblock"><label class="q" for="ci-text">Any other notable symptoms?</label><textarea id="ci-text" class="field" data-input="ciText" placeholder="e.g. I have bad cramps, a headache, and I\'m moody">' + esc(sh.text) + '</textarea><div id="ai-box">' + aiBoxView(vm.aiBox) + '</div></div>';
  return sheetFrame('Daily check-in', vm.dayLong + (vm.isToday ? ' (today)' : ''), b,
    (sh.err ? '<p class="err" role="alert">' + esc(sh.err) + '</p>' : '') + '<button class="btn btn-primary btn-block" data-act="ciSave">' + (sh.isNew ? 'Save check-in' : 'Save changes') + '</button>');
}
