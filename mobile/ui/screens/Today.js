/* Today: the phone version of TodayView. All of its data comes from TodayPresenter.model(), shared
   with the website; taps run the same presenter actions. */
import { View, Pressable } from 'react-native';
import { Text } from '../Text';
import Svg, { Path, Circle } from 'react-native-svg';
import { useApp, useColors } from '../core/AppContext';
import { Screen, T, H1, H2, Sub, Small, Eyebrow, Btn, Card, Note, Tag, Icon, Chips, ViewingPill, ReqTracker, SymptomChooser, NoSubject, AI_NOTE } from '../components';

export function TodayScreen() {
  const app = useApp(), c = useColors();
  if (!app.ctx || !app.ctx.me) return null;
  const vm = app.presenters.today.model(app.ctx);
  if (vm.noSubject) return <NoSubject />;
  return (
    <View style={{ flex: 1 }}>
    <Screen contentStyle={vm.canLogPain ? { paddingBottom: 96 } : null}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <RoundBtn icon="left" label="Previous day" disabled={vm.n <= -7} onPress={() => app.act('dayPrev')} />
        <View style={{ flex: 1, alignItems: 'center' }}><H1 style={{ fontSize: 24 }}>{vm.dayName}</H1><Small muted>{vm.dayLong}</Small></View>
        <RoundBtn icon="right" label="Next day" disabled={vm.n >= 7} onPress={() => app.act('dayNext')} />
      </View>
      {vm.n !== 0 ? <Btn kind="text" small title="Back to today" style={{ alignSelf: 'center' }} onPress={() => app.act('dayToday')} /> : null}
      <ViewingPill p={vm.pill} />
      {vm.approvals.map((b) => <Approval key={b.supporter} b={b} />)}
      {vm.openRequests.map((l) => <ReqTracker key={l.owner} l={l} />)}
      {vm.paused ? (
        <Card><H2>Predictions are paused</H2><Sub>{vm.paused.own ? (vm.paused.meno ? 'You said you\'ve reached menopause, so period and phase predictions are turned off. Any bleeding after menopause is worth checking with a doctor.' : 'You said you\'re pregnant, so period and phase predictions are turned off. Your doctor or midwife is the best guide right now.') : vm.paused.name + '\'s predictions are paused right now, so there is no cycle estimate to show.'}</Sub>
          {vm.paused.own ? <Btn kind="text" small title="Update in Profile" onPress={() => app.go('#/profile')} /> : null}</Card>
      ) : (
        <>
          <Ring info={vm.cycle.info} />
          <View style={{ alignItems: 'center', gap: 4 }}>
            <T style={{ fontSize: 18, fontWeight: '700', color: c.plum, textAlign: 'center' }}>{vm.cycle.countdown}</T>
            <Btn kind="text" small title={'Learn about the ' + vm.cycle.phaseArticle.name + ' phase'} onPress={() => app.go('#/library/phases/' + vm.cycle.phaseArticle.id)} />
          </View>
          {vm.cycle.uncertainWho ? <Small muted style={{ textAlign: 'center' }}>{vm.cycle.uncertainWho} cycle can be less predictable right now, so treat these dates as rough estimates.</Small> : null}
        </>
      )}
      {vm.flag ? <FlagCard f={vm.flag} /> : null}
      {vm.checkin ? <Checkin ci={vm.checkin} /> : null}
      {vm.glance ? <Glance g={vm.glance} /> : null}
      <Note>{AI_NOTE}</Note>
    </Screen>
    {vm.canLogPain ? (
      <Pressable accessibilityRole="button" onPress={() => app.act('openPain')}
        style={({ pressed }) => ({ position: 'absolute', right: 16, bottom: 16, minHeight: 56, paddingLeft: 18, paddingRight: 22, borderRadius: 999, backgroundColor: pressed ? c.priD : c.pri, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 4, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } })}>
        <Icon name="pulse" size={22} color={c.onPri} width={2.2} /><Text style={{ color: c.onPri, fontWeight: '700', fontSize: 17 }}>Log pain</Text>
      </Pressable>
    ) : null}
    </View>
  );
}

function RoundBtn({ icon, label, onPress, disabled }) {
  const c = useColors();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}><Icon name={icon} size={20} width={2} /></Pressable>;
}

/** Donut slice from angle a0 to a1 (fractions of a turn, 0 = top). */
function slice(cx, cy, ro, ri, a0, a1) {
  const pt = (r, a) => [cx + r * Math.sin(a * 2 * Math.PI), cy - r * Math.cos(a * 2 * Math.PI)];
  const big = a1 - a0 > 0.5 ? 1 : 0, [x0, y0] = pt(ro, a0), [x1, y1] = pt(ro, a1), [x2, y2] = pt(ri, a1), [x3, y3] = pt(ri, a0);
  return 'M' + x0 + ' ' + y0 + ' A' + ro + ' ' + ro + ' 0 ' + big + ' 1 ' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2 + ' A' + ri + ' ' + ri + ' 0 ' + big + ' 0 ' + x3 + ' ' + y3 + ' Z';
}

/** The cycle ring, same phases and colors as the website. info = predictor.dayInfo() */
function Ring({ info }) {
  const c = useColors(), L = info.L, P = info.P, ov = info.ov, size = 220, cx = size / 2, gap = 0.004;
  const segs = [[c.phPeriod, 0, P, 'Period'], [c.phFol, P, ov - 3, 'Follicular'], [c.phOv, ov - 3, ov + 1, 'Ovulation'], [c.phLut, ov + 1, L, 'Luteal']];
  const cur = { Period: 0, Follicular: 1, 'Ovulation window': 2, Luteal: 3 }[info.phase];
  const at = (info.day - 0.5) / L, mx = cx + 95 * Math.sin(at * 2 * Math.PI), my = cx - 95 * Math.cos(at * 2 * Math.PI);
  return (
    <View style={{ alignItems: 'center', gap: 12 }} accessible accessibilityLabel={'Cycle day ' + info.day + ' of about ' + L + ', ' + info.phase + ' phase'}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          {segs.map((s, i) => s[2] > s[1] ? <Path key={i} d={slice(cx, cx, 106, 84, s[1] / L + gap, s[2] / L - gap)} fill={s[0]} /> : null)}
          <Circle cx={mx} cy={my} r={9} fill={c.card} stroke={c.plum} strokeWidth={3} />
        </Svg>
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Small muted>Cycle day</Small>
          <Text style={{ fontSize: 48, fontWeight: '700', color: c.plum }}>{info.day}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: segs[cur][0] }} /><Small style={{ fontWeight: '600' }}>{info.phase}</Small></View>
        </View>
      </View>
      <Chips style={{ justifyContent: 'center' }}>
        {segs.map((s, i) => <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, opacity: i === cur ? 1 : 0.75 }}><View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s[0] }} /><Small style={{ fontWeight: i === cur ? '700' : '400' }}>{s[3]} <Text style={{ color: c.muted }}>days {s[1] + 1}{s[2] > s[1] + 1 ? '–' + s[2] : ''}</Text></Small></View>)}
      </Chips>
    </View>
  );
}

function Approval({ b }) {
  const app = useApp(), c = useColors(), named = b.rel && b.rel !== 'Other';
  return (
    <Card style={{ backgroundColor: c.soft, borderColor: c.peach2 }}>
      <T style={{ fontWeight: '700' }}>{b.name} wants to connect{named ? ' as your ' + b.rel.toLowerCase() : ''}</T>
      <Small muted>As {named ? 'your ' + b.rel.toLowerCase() : 'a close relationship'}, they'd see your estimated calendar with a focus on {b.focus}. They never see your check-ins, habits or calendar.</Small>
      <SymptomChooser share={b.share} id={b.supporter} name={b.name} act="approveShareSym" detailsKey={'req-' + b.supporter} intro="Choose before approving. You can change this later in Profile." />
      <Chips><Btn small title="Approve" onPress={() => app.act('linkApprove', { 'data-id': b.supporter })} /><Btn small kind="ghost" title="Decline" onPress={() => app.act('linkDecline', { 'data-id': b.supporter })} /></Chips>
    </Card>
  );
}

function FlagCard({ f }) {
  const app = useApp(), c = useColors();
  return (
    <Card style={{ borderColor: c.pri, borderWidth: 1.5 }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icon name="info" size={20} color={c.pri} width={2.2} /><View style={{ flex: 1 }}><Eyebrow>WORTH A LOOK</Eyebrow><H2>{f.title}</H2></View></View>
      <T style={{ fontSize: 15 }}>{f.text}</T>
      <Chips><Btn small title="See health check" onPress={() => app.act('flagSee')} /><Btn small kind="outline" title="Not now" onPress={() => app.act('flagNotNow', { 'data-key': f.key })} /></Chips>
    </Card>
  );
}

function Checkin({ ci }) {
  const app = useApp(), c = useColors();
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => app.act('openCheckin', { 'data-day': ci.k })}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, backgroundColor: ci.log ? c.soft : c.peach, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.pri, alignItems: 'center', justifyContent: 'center' }}><Icon name={ci.icon} size={20} color={c.onPri} width={2.2} /></View>
        <View style={{ flex: 1 }}><T style={{ fontSize: 17, fontWeight: '700', color: c.plum }}>{ci.title}</T>{ci.sub ? <Small muted>{ci.sub}</Small> : null}</View>
        <Icon name="right" size={20} color={c.plum} width={2} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => app.act('openHabits', { 'data-day': ci.habDay })}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, opacity: pressed ? 0.85 : 1 })}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: ci.habDone ? c.pri : c.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name={ci.habDone ? 'check' : 'clip'} size={18} color={ci.habDone ? c.onPri : c.pri} width={2.2} /></View>
        <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>Daily Habits Check-in</T>{ci.habDone ? <Small muted>Done for {ci.habWhen} · tap to edit</Small> : null}</View>
        <Icon name="right" size={20} color={c.plum} width={2} />
      </Pressable>
      {ci.loggedSummary ? <Card><Eyebrow>WHAT YOU LOGGED</Eyebrow><T style={{ fontSize: 15 }}>{ci.loggedSummary}</T></Card> : null}
    </>
  );
}

function Glance({ g }) {
  const app = useApp(), c = useColors();
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><H2 style={{ flex: 1 }}>{g.title}</H2><Tag>AI ESTIMATE</Tag></View>
      {g.focusLine ? <Small muted>{g.focusLine}</Small> : null}
      {g.rows.map((r) => (
        <View key={r.key} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: r.open }} onPress={() => app.act('gToggle', { 'data-k': r.key })} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name={r.icon} size={22} color={c.pri} /></View>
            <View style={{ flex: 1, gap: 2 }}>
              <Small muted style={{ fontWeight: '600' }}>{r.label}</Small>
              <T style={{ fontSize: 15 }}>{r.value}</T>
              {r.note ? <Small style={{ color: c.pri, fontWeight: '600' }}>{r.note}</Small> : null}
            </View>
            <Text style={{ color: c.priD, fontWeight: '700', fontSize: 13 }}>{r.open ? 'Less' : 'Why'}</Text>
          </Pressable>
          {r.open ? <View style={{ marginTop: 8, marginLeft: 52, padding: 12, borderRadius: 12, backgroundColor: c.soft, gap: 4 }}><Small>{r.extra}</Small><Btn kind="text" small title={'Read more about ' + r.link[1]} onPress={() => app.go('#/library/' + r.link[0])} /></View> : null}
        </View>
      ))}
    </Card>
  );
}
