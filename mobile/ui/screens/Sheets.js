/* The daily check-in, the habits survey and the streak celebration: the phone versions of
   CheckinSheetView, HabitsSheetView and CelebrateView, from SheetPresenter.model(). */
import { useEffect, useRef } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { Text } from '../Text';
import { useApp, useColors } from '../core/AppContext';
import { T, H2, Sub, Small, Label, Btn, Chip, Chips, Field, Icon } from '../components';
import { symptomLabel } from '../../../src/model/ai/symptomReader.js';
import { hourLabel, ANCHORS } from '../../../src/model/pain.js';

export function CheckinSheet({ vm }) {
  const app = useApp(), c = useColors(), sh = vm.sheet, when = vm.isToday ? 'today' : 'on ' + vm.dayShort;
  const setText = (v) => { sh.text = v; app.redraw(); };
  return (
    <>
      <Q label={vm.isToday ? 'Are you on your period today?' : 'Were you on your period ' + when + '?'}>
        <View style={{ flexDirection: 'row', gap: 8 }}>{['Yes', 'No'].map((o) => <Chip key={o} tile on={sh.period === o} label={o} onPress={() => app.act('ciPeriod', { 'data-v': o })} />)}</View>
      </Q>
      {sh.period === 'Yes' ? (
        <Q label={'How heavy ' + (vm.isToday ? 'is' : 'was') + ' your flow?'} hint="Spotting is a few drops. Heavy means changing a pad or tampon every couple of hours.">
          <View style={{ flexDirection: 'row', gap: 6 }}>{['Spotting', 'Light', 'Medium', 'Heavy'].map((o) => <Chip key={o} tile small on={sh.flow === o} label={o} onPress={() => app.act('ciFlow', { 'data-v': o })} />)}</View>
        </Q>
      ) : null}
      {sh.period === 'Yes' && vm.asksStart ? (
        <Q label="About what time did it start? (optional)" hint="Your hourly pain pattern lines up on when each period starts. If it started overnight, pick when you noticed.">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
            <Chip small on={sh.startHour == null} label="Not sure" onPress={() => { sh.startHour = null; app.redraw(); }} />
            {Array.from({ length: 24 }, (_, h) => <Chip key={h} small on={sh.startHour === h} label={hourLabel(h)} onPress={() => { sh.startHour = h; app.redraw(); }} />)}
          </ScrollView>
        </Q>
      ) : null}
      {vm.asksPeak ? (
        <Q label={'What was the peak of your pain ' + when + '?'} hint="0 is no pain, 10 is the worst you can imagine. Tap it again to clear. Private: never shared.">
          <PainLevels level={sh.peak} onPick={(n) => app.act('ciPeak', { 'data-v': n })} />
        </Q>
      ) : null}
      {vm.usual.length ? (
        <Q label="Any of your usual symptoms?" hint="From your sign-up answers. Tap any that apply.">
          <Chips>{vm.usual.map((u) => <Chip key={u} on={sh.picked.indexOf(u) > -1} label={u} onPress={() => app.act('ciUsual', { 'data-v': u })} />)}</Chips>
        </Q>
      ) : null}
      <Q label="Any other notable symptoms?">
        <Field multiline value={sh.text} onChangeText={setText} placeholder="e.g. I have bad cramps, a headache, and I'm moody" style={{ minHeight: 90, paddingTop: 12, textAlignVertical: 'top' }} accessibilityLabel="Any other notable symptoms" />
        <AiBox box={vm.aiBox} />
      </Q>
    </>
  );
}

function AiBox({ box }) {
  const app = useApp(), c = useColors();
  if (!box.text.trim()) return <Small muted>✦ AI will list what it understood here so you can check it.</Small>;
  if (!box.items.length) return <Panel><Small><Text style={{ fontWeight: '700' }}>AI didn't find any symptoms it knows.</Text> That's okay. Your note is still saved as you wrote it.</Small></Panel>;
  const severe = box.items.some((i) => i.level === 'Severe' && box.removed.indexOf(i.name) < 0);
  return (
    <Panel>
      <Small style={{ fontWeight: '700' }}>✦ AI understood:</Small>
      <Chips>{box.items.map((i) => {
        const off = box.removed.indexOf(i.name) > -1;
        return (
          <Pressable key={i.name} accessibilityRole="button" accessibilityLabel={symptomLabel(i) + (off ? ', removed. Tap to add back' : '. Tap to remove')} onPress={() => app.act('aiChip', { 'data-v': i.name })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, backgroundColor: off ? c.card : i.mood ? c.phLut : c.pri, borderWidth: off ? 1.5 : 0, borderColor: c.chipline, borderStyle: off ? 'dashed' : 'solid' }}>
            <Text style={{ color: off ? c.muted : c.onPri, fontWeight: '600', textDecorationLine: off ? 'line-through' : 'none' }}>{symptomLabel(i)}</Text>
            {off ? null : <Icon name="close" size={14} color={c.onPri} width={2.4} />}
          </Pressable>
        );
      })}</Chips>
      <Small muted>Tap a chip to remove it if AI got it wrong. AI can make mistakes.</Small>
      {severe ? <Warn>Severe pain that keeps you from normal activities is worth talking to a doctor about.</Warn> : null}
    </Panel>
  );
}

/** 0 on its own row, then 1-5 and 6-10, as on the website. */
export function PainLevels({ level, onPick }) {
  const c = useColors();
  const cell = (n) => {
    const on = level === n, a = ANCHORS[n];
    return (
      <Pressable key={n} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={n + (a ? ', ' + a : '')} onPress={() => onPick(n)}
        style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: on ? c.pri : c.chipline, backgroundColor: on ? c.pri : c.card, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: on ? c.onPri : c.ink, fontWeight: '700', fontSize: 17 }}>{n}{n === 0 ? '  No pain' : ''}</Text>
      </Pressable>
    );
  };
  return <View accessibilityRole="radiogroup" style={{ gap: 6 }}><View style={{ flexDirection: 'row' }}>{cell(0)}</View><View style={{ flexDirection: 'row', gap: 6 }}>{[1, 2, 3, 4, 5].map(cell)}</View><View style={{ flexDirection: 'row', gap: 6 }}>{[6, 7, 8, 9, 10].map(cell)}</View></View>;
}

export function HabitsSheet({ vm }) {
  const app = useApp(), sh = vm.sheet;
  const set = (k) => (v) => { sh[k] = v; sh.err = ''; app.redraw(); };
  return (
    <>
      <Q label="What types of food did you eat?">
        <Field multiline value={sh.food} onChangeText={set('food')} placeholder="Ex: I had some chocolate, a decent amount of dairy, and a few turkey sandwiches" style={{ minHeight: 90, paddingTop: 12, textAlignVertical: 'top' }} accessibilityLabel="What types of food did you eat" />
        <FoodBox box={vm.foodBox} />
      </Q>
      <Q label="Did you take any medications?">
        <Chips>
          {vm.meds.map((m) => <Chip key={m} on={sh.meds.indexOf(m) > -1} label={m} onPress={() => app.act('hbMed', { 'data-v': m })} />)}
          <Chip on={sh.otherOn} label="Other" onPress={() => app.act('hbOther')} />
        </Chips>
        {sh.otherOn ? <Field value={sh.medOther} onChangeText={set('medOther')} placeholder="What else did you take?" accessibilityLabel="Other medication" /> : null}
      </Q>
      <Q label="How long did you sleep?">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Field style={{ width: 120 }} keyboardType="decimal-pad" value={sh.sleep} onChangeText={set('sleep')} placeholder="e.g. 7.5" accessibilityLabel="Hours of sleep" /><Sub>hours</Sub></View>
      </Q>
      <Q label="Did you exercise?">
        <View style={{ flexDirection: 'row', gap: 8 }}>{['Yes', 'No'].map((o) => <Chip key={o} tile on={sh.ex === o} label={o} onPress={() => app.act('hbEx', { 'data-v': o })} />)}</View>
      </Q>
      {sh.ex === 'Yes' ? (
        <>
          <Q label="How long did you exercise?"><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Field style={{ width: 120 }} keyboardType="number-pad" value={sh.exMin} onChangeText={set('exMin')} placeholder="e.g. 30" accessibilityLabel="Minutes of exercise" /><Sub>minutes</Sub></View></Q>
          <Q label="What types?"><Chips>{['Aerobic', 'Strength', 'Flexibility', 'Balance'].map((o) => <Chip key={o} on={sh.types.indexOf(o) > -1} label={o} onPress={() => app.act('hbType', { 'data-v': o })} />)}</Chips></Q>
        </>
      ) : null}
    </>
  );
}

function FoodBox({ box }) {
  const app = useApp(), c = useColors();
  if (!box.food.trim()) return null;
  if (!box.items.length) return <Small muted>AI couldn't pick out any foods yet. Your note is still saved as you wrote it.</Small>;
  return (
    <Panel>
      <Small style={{ fontWeight: '700' }}>✦ AI found these foods:</Small>
      {box.items.map((x) => {
        const off = box.removed.indexOf(x.name) > -1, editing = box.editing === x.name;
        return (
          <View key={x.name} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8, gap: 6, opacity: off ? 0.6 : 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ flex: 1 }}><T style={{ fontWeight: '700', fontSize: 15 }}>{x.name}</T><Small muted>{off ? 'Removed' : (x.cats.length ? x.cats.join(', ') : 'No food group') + (x.user ? ' · set by you' : '')}</Small></View>
              {off ? null : <Btn small kind="text" title={editing ? 'Done' : 'Change group'} onPress={() => app.act('foodEdit', { 'data-v': x.name })} />}
              <Pressable accessibilityRole="button" accessibilityLabel={(off ? 'Add back ' : 'Remove ') + x.name} onPress={() => app.act('foodChip', { 'data-v': x.name })} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}><Icon name={off ? 'plus' : 'close'} size={16} color={c.pri} width={2.2} /></Pressable>
            </View>
            {editing && !off ? (
              <View style={{ gap: 6 }}>
                <Small muted>Which food groups is {x.name.toLowerCase()}? Choose any.</Small>
                <Chips>{box.groups.map((g) => <Chip key={g} small on={x.cats.indexOf(g) > -1} label={g} onPress={() => app.act('foodCat', { 'data-v': x.name, 'data-c': g })} />)}</Chips>
                {x.user ? <Btn small kind="text" title="Go back to AI's guess" onPress={() => app.act('foodReset', { 'data-v': x.name })} /> : null}
              </View>
            ) : null}
          </View>
        );
      })}
      <Small><Text style={{ fontWeight: '700' }}>Food groups:</Text> {box.cats.length ? box.cats.join(', ') : 'none recognized yet'}</Small>
      <Small muted>If AI sorted a food wrong, tap Change group. The app remembers your choice next time. AI can make mistakes.</Small>
    </Panel>
  );
}

export function Celebrate({ vm }) {
  const app = useApp(), c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14, backgroundColor: c.bg }}>
      <Text accessibilityElementsHidden style={{ fontSize: 96, fontWeight: '800', color: c.pri }}>{vm.n}</Text>
      <H2 style={{ fontSize: 26, lineHeight: 32 }}>{vm.n}-day streak!</H2>
      <Sub style={{ textAlign: 'center', maxWidth: 290 }}>{vm.n === 1 ? 'Nice start! Check in tomorrow to keep it going.' : 'Each check-in makes your predictions a little smarter.'}</Sub>
      <Btn title="Continue" style={{ alignSelf: 'stretch' }} onPress={() => app.act('celDone')} />
      {vm.habitsDone ? null : (
        <Pressable accessibilityRole="button" onPress={() => app.act('celHabits')} style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: 18, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card }}>
          <View style={{ flex: 1, gap: 2 }}><T style={{ fontWeight: '700' }}>Complete your daily habits survey for yesterday?</T><Small muted>Food, medications, sleep and exercise. Optional, and it doesn't affect your streak.</Small></View>
          <Icon name="right" size={20} color={c.plum} width={2} />
        </Pressable>
      )}
    </View>
  );
}

// ---------- Small pieces ----------
function Q({ label, hint, children }) { return <View style={{ gap: 10 }}><Label>{label}</Label>{hint ? <Small muted>{hint}</Small> : null}{children}</View>; }
function Panel({ children }) { const c = useColors(); return <View style={{ gap: 8, padding: 12, borderRadius: 14, backgroundColor: c.soft }}>{children}</View>; }
function Warn({ children }) { const c = useColors(); return <View style={{ backgroundColor: c.rose, borderRadius: 10, padding: 10 }}><Small style={{ color: c.plum }}>{children}</Small></View>; }

// ---------- Log pain ----------
const ROW = 44;

/** One scroll wheel (day, hour, minutes or AM/PM). It settles on the middle row; a tap picks too.
    The hour wheel loops like a phone alarm (11, 12, 1, ...): it holds many copies of the 12 hours
    and quietly moves back to the middle copy whenever it settles, so it never reaches an end. */
const LOOP_COPIES = 21;

function Wheel({ col }) {
  const app = useApp(), c = useColors(), ref = useRef(null), pos = useRef(-1);
  const n = col.items.length, loop = col.col === 'hour';
  const list = loop ? Array.from({ length: n * LOOP_COPIES }, (_, i) => col.items[i % n]) : col.items;
  const middle = loop ? Math.floor(LOOP_COPIES / 2) * n : 0;
  const sel = Math.max(0, col.items.findIndex((x) => x.on));
  /** The row to show the chosen value on: in the middle copy, or the copy nearest where the wheel is. */
  const rowFor = (i) => {
    if (!loop) return i;
    if (pos.current < 0) return middle + i;
    const base = pos.current - (((pos.current % n) + n) % n);
    return [base - n + i, base + i, base + n + i].reduce((a, b) => (Math.abs(b - pos.current) < Math.abs(a - pos.current) ? b : a));
  };
  const scrollTo = (row) => { pos.current = row; if (ref.current) ref.current.scrollTo({ y: row * ROW, animated: false }); };
  useEffect(() => { if (pos.current < 0 || (loop ? ((pos.current % n) + n) % n : pos.current) !== sel) scrollTo(rowFor(sel)); }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (x) => { if (!x.on) app.act('painWheel', { 'data-col': col.col, 'data-v': x.v }); };
  const settle = (e) => {
    const row = Math.min(list.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ROW)));
    pos.current = row;
    if (loop && Math.abs(row - middle) > n) scrollTo(middle + (row % n)); // back to the middle copy, same value
    pick(list[row]);
  };
  return (
    <View style={{ flex: col.col === 'day' ? 1.6 : 1 }}>
      <Small muted style={{ textAlign: 'center', marginBottom: 4 }}>{col.label}</Small>
      <View style={{ height: ROW * 3, borderRadius: 12, backgroundColor: c.soft, overflow: 'hidden' }}>
        <View pointerEvents="none" style={{ position: 'absolute', top: ROW, left: 4, right: 4, height: ROW, borderRadius: 10, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.pri }} />
        <ScrollView ref={ref} onLayout={() => scrollTo(pos.current < 0 ? rowFor(sel) : pos.current)} accessibilityRole="adjustable" accessibilityLabel={col.label} showsVerticalScrollIndicator={false} snapToInterval={ROW} decelerationRate="fast"
          contentContainerStyle={{ paddingVertical: ROW }} onMomentumScrollEnd={settle} onScrollEndDrag={(e) => { if (!e.nativeEvent.velocity || Math.abs(e.nativeEvent.velocity.y) < 0.05) settle(e); }} nestedScrollEnabled>
          {list.map((x, i) => (
            <Pressable key={x.v + '-' + i} accessibilityRole="button" accessibilityState={{ selected: x.on, disabled: x.disabled }} onPress={() => { pos.current = i; pick(x); }} style={{ height: ROW, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 18, fontWeight: x.on ? '700' : '500', color: x.on ? c.plum : c.ink, opacity: x.disabled ? 0.35 : 1 }}>{x.label}{x.logged ? ' •' : ''}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

export function PainSheet({ vm }) {
  const app = useApp(), c = useColors(), sh = app.ui.sheet, p = vm.picker;
  return (
    <>
      {vm.lead ? <Label>{vm.lead}</Label> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Text style={{ fontSize: 48, fontWeight: '800', color: vm.level == null ? c.chipline : c.plum, minWidth: 56, textAlign: 'center' }}>{vm.level == null ? '–' : vm.level}</Text>
        <View style={{ flex: 1 }}><T style={{ fontWeight: '700', fontSize: 18 }}>{vm.word}</T><Small muted>{vm.hint}</Small></View>
      </View>
      <PainLevels level={vm.level} onPick={(n) => app.act('painLevel', { 'data-v': n })} />
      {p ? (
        <Q label="When">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.soft, borderRadius: 12, paddingHorizontal: 12, minHeight: 48 }}>
            <T style={{ flex: 1 }}>{p.when === 'now' ? <><Text style={{ fontWeight: '700' }}>Now</Text> · {p.nowLabel}</> : p.canNow ? 'Scroll or tap to set the time' : p.dayLabel}</T>
            {p.when === 'now' ? <Btn kind="text" small title="Change" onPress={() => app.act('painChangeTime')} /> : p.canNow ? <Btn kind="text" small title="Back to now" onPress={() => app.act('painNow')} /> : null}
          </View>
          {p.when === 'now' ? null : <View style={{ flexDirection: 'row', gap: 8 }}>{p.cols.map((col) => <Wheel key={col.col} col={col} />)}</View>}
          {p.when !== 'now' && p.note ? <Small muted>{p.note}</Small> : null}
        </Q>
      ) : null}
      {vm.tried ? (
        <Q label="What did you take or try? (optional)">
          <Chips>{vm.tried.map((t) => <Chip key={t} on={vm.took.indexOf(t) > -1} label={t} onPress={() => app.act('painTry', { 'data-v': t })} />)}</Chips>
          {vm.took.indexOf('Pain reliever') > -1 ? <Field value={sh.reliever} onChangeText={(v) => { sh.reliever = v; app.redraw(); }} maxLength={100} placeholder="e.g. Ibuprofen" accessibilityLabel="Which pain reliever (optional)" /> : null}
        </Q>
      ) : null}
      <Small muted>Private: your pain log is never shared, not even with close relationships.</Small>
    </>
  );
}
