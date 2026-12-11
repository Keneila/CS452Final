/* Daily habits survey sheet: food, medications, sleep and exercise. */
import { esc, svg, I, chip, dv, sheetFrame } from './components.js';

/** Foods the AI found. vm = { food, items (from readFoodItems), removed, editing, groups (all food groups), cats (groups of kept foods) } */
export function foodBoxView(vm) {
  if (!vm.food.trim()) return '';
  const f = vm.items;
  if (!f.length) return '<p class="small muted">AI couldn\'t pick out any foods yet. Your note is still saved as you wrote it.</p>';
  return '<div class="aibox"><p class="small"><b>' + svg(I.spark, 14, 'var(--pri)', 2) + ' AI found these foods:</b></p><ul class="foodlist">' + f.map((x) => {
    const off = vm.removed.indexOf(x.name) > -1, editing = vm.editing === x.name;
    return '<li class="foodrow' + (off ? ' off' : '') + '"><div class="foodrow-top"><span class="foodrow-text"><b>' + esc(x.name) + '</b><span class="small muted">' + (off ? 'Removed' : esc(x.cats.length ? x.cats.join(', ') : 'No food group') + (x.user ? ' · set by you' : '')) + '</span></span>' +
      (off ? '' : '<button type="button" class="btn-text foodrow-btn" data-act="foodEdit" ' + dv(x.name) + ' aria-expanded="' + editing + '">' + (editing ? 'Done' : 'Change group') + '</button>') +
      '<button type="button" class="icon-btn foodrow-x" data-act="foodChip" ' + dv(x.name) + ' aria-label="' + (off ? 'Add back ' : 'Remove ') + esc(x.name) + '">' + svg(off ? I.plus : I.close, 16, 'var(--pri)', 2.2) + '</button></div>' +
      (editing && !off ? '<div class="foodrow-edit"><p class="small muted">Which food groups is ' + esc(x.name.toLowerCase()) + '? Choose any.</p><div class="chips" style="gap:6px">' + vm.groups.map((g) => chip(x.cats.indexOf(g) > -1, 'foodCat', dv(x.name) + ' data-c="' + esc(g) + '"', esc(g), 'chip chip-sm')).join('') + '</div>' + (x.user ? '<button type="button" class="btn-text" style="font-size:13px;min-height:36px;padding-left:0" data-act="foodReset" ' + dv(x.name) + '>Go back to AI\'s guess</button>' : '') + '</div>' : '') + '</li>';
  }).join('') + '</ul>' +
    '<p class="small"><b>Food groups:</b> ' + esc(vm.cats.length ? vm.cats.join(', ') : 'none recognized yet') + '</p><p class="small muted">If AI sorted a food wrong, tap <b>Change group</b>. The app remembers your choice next time. Tap × to remove a food. AI can make mistakes.</p></div>';
}

/** vm = { sheet, meds: string[] (usual meds + 'None'), sub, foodBox: foodBoxView vm } */
export function HabitsSheetView(vm) {
  const sh = vm.sheet;
  let b = '<div class="qblock"><label class="q" for="hb-food">What types of food did you eat?</label><textarea id="hb-food" class="field" data-input="hbFood" placeholder="Ex: I had some chocolate, a decent amount of dairy, and a few turkey sandwiches">' + esc(sh.food) + '</textarea><div id="food-box">' + foodBoxView(vm.foodBox) + '</div></div>' +
    '<div class="qblock"><p class="q">Did you take any medications?</p><div class="chips">' + vm.meds.map((m) => chip(sh.meds.indexOf(m) > -1, 'hbMed', dv(m), esc(m))).join('') + chip(sh.otherOn, 'hbOther', '', 'Other') + '</div>' +
    (sh.otherOn ? '<label class="sr" for="hb-other">Other medication</label><input id="hb-other" class="field" type="text" placeholder="What else did you take?" value="' + esc(sh.medOther) + '" data-input="hbOtherText">' : '') + '</div>' +
    '<div class="qblock"><label class="q" for="hb-sleep">How long did you sleep?</label><div class="unitrow"><input id="hb-sleep" class="field" type="number" inputmode="decimal" min="0" max="24" step="0.5" placeholder="e.g. 7.5" value="' + esc(sh.sleep) + '" data-input="hbSleep"><span class="sub">hours</span></div></div>' +
    '<div class="qblock"><p class="q">Did you exercise?</p><div class="tiles cols-2">' + ['Yes', 'No'].map((o) => chip(sh.ex === o, 'hbEx', dv(o), o, 'tile')).join('') + '</div></div>';
  if (sh.ex === 'Yes') {
    b += '<div class="qblock"><label class="q" for="hb-exm">How long did you exercise?</label><div class="unitrow"><input id="hb-exm" class="field" type="number" inputmode="numeric" min="0" max="1440" step="5" placeholder="e.g. 30" value="' + esc(sh.exMin) + '" data-input="hbExMin"><span class="sub">minutes</span></div></div>' +
      '<div class="qblock"><p class="q">What types?</p><div class="chips">' + ['Aerobic', 'Strength', 'Flexibility', 'Balance'].map((o) => chip(sh.types.indexOf(o) > -1, 'hbType', dv(o), o)).join('') + '</div></div>';
  }
  return sheetFrame('Daily Habits Check-in', vm.sub, b, (sh.err ? '<p class="err" role="alert">' + esc(sh.err) + '</p>' : '') + '<button class="btn btn-primary btn-block" data-act="hbSave">Save habits</button><p class="small muted" style="text-align:center">Optional. Doesn\'t affect your streak.</p>');
}
