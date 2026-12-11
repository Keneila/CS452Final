/* Calendar: the phone version of CalendarView and TopicView, from CalendarPresenter.model(). */
import { View, Pressable, Linking } from 'react-native';
import { Text } from '../Text';
import { useApp, useColors } from '../core/AppContext';
import { Screen, T, H1, H2, Sub, Small, Eyebrow, Btn, Card, Note, Icon, Row, ViewingPill, NoSubject } from '../components';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const BADGE = { today: 'Today', estimate: 'Estimate', logged: 'Logged', notLogged: 'Not logged', prediction: 'Prediction' };

export function CalendarScreen() {
  const app = useApp();
  if (!app.ctx || !app.ctx.me) return null;
  const r = app.presenters.calendar.model(app.ctx);
  if (r.kind === 'noSubject') return <NoSubject />;
  if (r.kind === 'topic') return <Topic vm={r.vm} />;
  if (r.kind === 'edit') return <EditMonth vm={r.vm} />;
  return <Month vm={r.vm} />;
}

function MonthHead({ title, children }) {
  const app = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <H1 style={{ flex: 1, fontSize: 24 }}>{title}</H1>
      {children}
      <Arrow icon="left" label="Previous month" onPress={() => app.act('calPrev')} />
      <Arrow icon="right" label="Next month" onPress={() => app.act('calNext')} />
    </View>
  );
}

function Arrow({ icon, label, onPress }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={20} width={2} /></Pressable>;
}

/** The 7-column month. cellStyle(cell) gives { bg, fg, border, dashed, dot }. */
function Grid({ blanks, cells, onPress, cellStyle, disabled }) {
  const c = useColors();
  const all = Array.from({ length: blanks }, () => null).concat(cells);
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>{WEEK.map((w, i) => <Text key={i} style={{ width: '14.28%', textAlign: 'center', color: c.muted, fontSize: 12, fontWeight: '700' }}>{w}</Text>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
        {all.map((cell, i) => {
          if (!cell) return <View key={'b' + i} style={{ width: '14.28%', height: 46 }} />;
          const s = cellStyle(cell), off = disabled && disabled(cell);
          return (
            <View key={cell.k} style={{ width: '14.28%', height: 46, alignItems: 'center', justifyContent: 'center' }}>
              <Pressable accessibilityRole="button" accessibilityLabel={cell.label} accessibilityState={{ selected: !!(cell.sel || cell.on), disabled: !!off }} disabled={off} onPress={() => onPress(cell)}
                style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: s.bg, borderWidth: s.border ? 2 : s.dashed ? 1.5 : 0, borderColor: s.border || s.dashed, borderStyle: s.dashed ? 'dashed' : 'solid', opacity: off ? 0.35 : 1 }}>
                <Text style={{ color: s.fg, fontWeight: s.bold ? '700' : '500', fontSize: 15 }}>{cell.d}</Text>
                {s.dot ? <View style={{ position: 'absolute', bottom: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: s.dot }} /> : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Month({ vm }) {
  const app = useApp(), c = useColors(), d = vm.day;
  const style = (cell) => {
    const has = (k) => cell.cls.split(' ').indexOf(k) > -1, sel = has('sel');
    if (has('period')) return { bg: c.phPeriod, fg: c.onPeriod, border: sel ? c.strong : null, bold: true, dot: has('logged') ? c.onPeriod : null };
    const s = { bg: sel ? c.strong : has('pred') ? c.rose : has('fertile') ? c.ovSoft : 'transparent', fg: sel ? c.onStrong : c.ink, dashed: has('pred') && !sel ? c.phPeriod : null, bold: has('today') || sel, dot: has('logged') ? (sel ? c.onStrong : c.pri) : null };
    if (has('today') && !sel) s.border = c.pri;
    return s;
  };
  return (
    <Screen>
      <ViewingPill p={vm.pill} />
      <MonthHead title={vm.title}>{vm.showToday ? <Btn small kind="outline" title="Today" onPress={() => app.act('calToday')} /> : null}</MonthHead>
      <Grid blanks={vm.blanks} cells={vm.cells} cellStyle={style} onPress={(cell) => app.act('calSel', { 'data-day': cell.k })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Legend color={c.phPeriod} label="Period logged" />
        <Legend color={c.rose} dashed={c.phPeriod} label="Estimated period" />
        {vm.showFertile ? <Legend color={c.ovSoft} label="Fertile window (est.)" /> : null}
        {vm.own ? <Legend color={c.pri} dot label="Checked in" /> : null}
      </View>
      {vm.canEdit ? <Btn small kind="outline" icon="pencil" title="Edit period days" style={{ alignSelf: 'flex-start' }} onPress={() => app.act('periodEdit')} /> : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
        <View style={{ flex: 1 }}><H2 style={{ fontSize: 20 }}>{d.title}</H2>{d.phaseLine ? <Sub style={{ fontSize: 14 }}>{d.phaseLine}</Sub> : null}</View>
        <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: d.badge === 'today' ? c.strong : d.badge === 'logged' ? c.pri : c.soft, borderWidth: d.badge === 'notLogged' ? 1 : 0, borderColor: c.chipline, borderStyle: 'dashed' }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: d.badge === 'today' ? c.onStrong : d.badge === 'logged' ? c.onPri : c.plum }}>{BADGE[d.badge]}</Text>
        </View>
      </View>
      {vm.missing ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Icon name="clip" size={28} color={c.pri} />
          <View style={{ flex: 1 }}><T style={{ fontWeight: '700', fontSize: 15 }}>{vm.missing.isToday ? 'You haven\'t checked in today' : 'No check-in this day'}</T><Small muted>{vm.missing.isToday ? 'A quick check-in helps the app learn your patterns.' : 'You can still add one.'}</Small></View>
          <Btn small title={vm.missing.isToday ? 'Check in now' : 'Add check-in'} onPress={() => app.act('openCheckin', { 'data-day': d.k })} />
        </Card>
      ) : null}
      {vm.logged ? <Card><CardHead title="WHAT YOU LOGGED" icon="pencil" text="Edit check-in" onPress={() => app.act('openCheckin', { 'data-day': d.k })} />{vm.logged.rows.map((r) => <Row key={r.label} label={r.label} value={r.value} onMore={() => app.act('topic', { 'data-topic': r.topic })} />)}</Card> : null}
      {vm.habits ? (
        <Card>
          <CardHead title="DAILY HABITS" icon={vm.habits.has ? 'pencil' : 'plus'} text={vm.habits.has ? 'Edit' : 'Add'} onPress={() => app.act('openHabits', { 'data-day': d.k })} />
          {vm.habits.has ? vm.habits.rows.map((r) => <Row key={r.label} label={r.label} value={r.value} onMore={() => app.act('topic', { 'data-topic': r.topic })} />) : <Small muted>Optional: food, medications, sleep and exercise.</Small>}
        </Card>
      ) : null}
      {vm.prediction ? <Card><Eyebrow>{vm.prediction.isPast ? 'ESTIMATE FOR THAT DAY' : 'PREDICTION'}</Eyebrow>{vm.prediction.rows.map((r) => <Row key={r.label} label={r.label} value={r.value} onMore={() => app.act('topic', { 'data-topic': r.topic })} />)}</Card> : null}
      <Note>AI can make mistakes. Predictions and fertile days are estimates, not medical advice or birth control. Ask a doctor about health concerns.</Note>
    </Screen>
  );
}

function CardHead({ title, icon, text, onPress }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Eyebrow>{title}</Eyebrow><Btn small kind="outline" icon={icon} title={text} onPress={onPress} /></View>;
}

function Legend({ color, label, dashed, dot }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: dot ? 6 : 12, height: dot ? 6 : 12, borderRadius: dot ? 3 : 4, backgroundColor: color, borderWidth: dashed ? 1.5 : 0, borderColor: dashed, borderStyle: 'dashed' }} /><Small>{label}</Small></View>;
}

function EditMonth({ vm }) {
  const app = useApp(), c = useColors();
  const style = (cell) => ({ bg: cell.on ? c.phPeriod : 'transparent', fg: cell.on ? c.onPeriod : c.ink, border: cell.changed ? c.strong : null, bold: cell.on });
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Btn kind="text" small title="Cancel" onPress={() => app.act('periodEditCancel')} />
        <H2 style={{ flex: 1, textAlign: 'center' }}>Edit period days</H2>
        <Btn small title="Save" onPress={() => app.act('periodEditSave')} />
      </View>
      <MonthHead title={vm.title} />
      <Grid blanks={vm.blanks} cells={vm.cells} cellStyle={style} disabled={(cell) => cell.future} onPress={(cell) => app.act('periodToggle', { 'data-day': cell.k })} />
      <Card>
        <H2 accessibilityLiveRegion="polite">{vm.edit.summary}</H2>
        <Small>Tap each day you had your period. Tap again to take it off. Use the arrows for other months; changes are kept until you save.</Small>
        <Small muted>Flow, symptoms and notes stay as they were. A day you add gets the period answer only; add the rest from its check-in.</Small>
      </Card>
    </Screen>
  );
}

function Topic({ vm }) {
  const app = useApp(), c = useColors(), t = vm.topic;
  return (
    <Screen>
      <Btn kind="text" small icon="left" title={'Back to ' + vm.backLabel} onPress={() => app.act('topicClose')} />
      <H1>{t.title}</H1>
      {vm.readerName ? <Small muted>Written for the person tracking their cycle. Where it says "you," think of {vm.readerName}.</Small> : null}
      <T>{t.intro}</T>
      <Card><H2>What can help</H2>{t.points.map((p, i) => <View key={i} style={{ flexDirection: 'row', gap: 8 }}><Text style={{ color: c.pri, fontSize: 16 }}>•</Text><T style={{ flex: 1, fontSize: 15 }}>{p}</T></View>)}</Card>
      <Card style={{ backgroundColor: c.rose, borderColor: c.rose }}><H2>When to see a doctor</H2><T style={{ fontSize: 15 }}>{t.doctor}</T></Card>
      {t.src ? (
        <Pressable accessibilityRole="link" onPress={() => Linking.openURL(t.src.url)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.card }}>
          <View style={{ flex: 1 }}><T style={{ fontWeight: '600', fontSize: 15 }}>{t.src.name}</T><Small muted>{t.src.domain} · opens in your browser</Small></View>
          <Icon name="ext" size={18} color={c.pri} width={2} />
        </Pressable>
      ) : null}
      <Btn kind="text" small title="Browse more in the Library" onPress={() => app.go('#/library')} />
      <Small muted>General information, not medical advice. Your doctor knows your health best.</Small>
    </Screen>
  );
}
