/* Insights: the phone versions of InsightsView, PhaseDetailView and the Pain tab (PainView), from
   InsightsPresenter.model() and PainPresenter.insightsData(). Which view is open lives in
   app.ui.insRoute ({ a: undefined | 'patterns' | 'pain', b: 'month' }), like the website's hash. */
import { View, Pressable } from 'react-native';
import { Text } from '../Text';
import { useRouter } from 'expo-router';
import { useApp, useColors } from '../core/AppContext';
import { Screen, T, H1, H2, Sub, Small, Btn, Card, Note, Icon, Chip, Chips, ViewingPill, NoSubject } from '../components';
import { PainChart, Spark } from './PainChart';

const AI_LINE = 'AI can make mistakes. These are estimates and patterns from your own logs, not causes or medical advice.';

/** Ring color and pale tint for each phase group, as on the website. */
function phaseColors(c, id) {
  return { period: [c.phPeriod, c.phPeriodTint], follicular: [c.phFol, c.phFolTint], ovulation: [c.phOv, c.phOvTint], after: [c.phLut, c.phLutTint], before: [c.phLut, c.phLutTint] }[id] || [c.pri, c.soft];
}
function tagColors(c, tag) { return { Period: c.phPeriodTint, Follicular: c.phFolTint, Ovulation: c.phOvTint, Luteal: c.phLutTint }[tag] || c.soft; }

export function InsightsScreen() {
  const app = useApp(), c = useColors();
  if (!app.ctx || !app.ctx.me) return null;
  const route = app.ui.insRoute || {};
  const r = app.presenters.insights.model(app.ctx, route);
  if (r.kind === 'noSubject') return <NoSubject />;
  const vm = r.vm;
  const setRoute = (a, b) => { app.ui.insRoute = { a, b }; app.redraw(); };
  const segs = [['week', 'Next 7 days', undefined], ['patterns', 'Your patterns', 'patterns']].concat(vm.painTab ? [['pain', 'Pain', 'pain']] : []);
  return (
    <Screen contentStyle={{ backgroundColor: c.bg }}>
      <H1>{vm.title}</H1>
      {vm.own && (!vm.paused || vm.painTab) ? (
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.soft, borderRadius: 14, padding: 4, gap: 4 }}>
          {segs.map(([v, label, a]) => {
            const on = vm.view === v;
            return <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => setRoute(a)} style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.card : 'transparent' }}><Text style={{ fontWeight: on ? '700' : '600', color: on ? c.plum : c.muted, fontSize: 14 }}>{label}</Text></Pressable>;
          })}
        </View>
      ) : null}
      {vm.sub ? <Sub style={{ color: c.sandSub }}>{vm.sub}</Sub> : null}
      <ViewingPill p={vm.pill} />
      {vm.view === 'pain' ? <PainTab vm={vm} setRoute={setRoute} />
        : vm.paused ? <Card><H2>Forecast paused</H2><Sub>{vm.paused}</Sub></Card>
        : vm.view === 'patterns' ? <Patterns vm={vm} /> : <Week vm={vm} />}
      <Note>{AI_LINE}</Note>
    </Screen>
  );
}

// ---------- Next 7 days ----------
function Week({ vm }) {
  const app = useApp(), c = useColors();
  return vm.days.map((d) => (
    <Card key={d.i} style={{ padding: 0, gap: 0, borderColor: d.period ? c.phPeriod : c.line, borderWidth: d.period ? 1.5 : 1 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: d.open }} onPress={() => app.act('fcToggle', { 'data-i': d.i })} style={{ padding: 14, gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T style={{ flex: 1, fontWeight: '700' }}>{d.label} <Text style={{ color: c.muted, fontWeight: '400' }}>· {d.date}</Text></T>
          <View style={{ backgroundColor: tagColors(c, d.tag), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><Text style={{ fontSize: 12, fontWeight: '700', color: c.plum }}>{d.tag}</Text></View>
          <View style={{ transform: [{ rotate: d.open ? '180deg' : '0deg' }] }}><Icon name="down" size={20} color={c.sandMuted} width={2} /></View>
        </View>
        <T style={{ fontSize: 15 }}>{d.head}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Small muted>Energy</Small>
          <View style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: c.soft, overflow: 'hidden' }}><View style={{ width: d.energy * 20 + '%', height: 8, backgroundColor: d.energy <= 1 ? c.pri : c.terra }} /></View>
          <Small style={{ fontWeight: '600' }}>{d.energyWord}</Small>
        </View>
      </Pressable>
      {d.open ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 8, borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12 }}>
          {d.event ? <Small><Text style={{ fontWeight: '700' }}>{d.event.title}</Text> {d.event.tip}</Small> : null}
          {d.rows.map((r) => <View key={r[0]} style={{ flexDirection: 'row', gap: 10 }}><Small style={{ width: 72, fontWeight: '700', color: c.sandMuted }}>{r[0]}</Small><Small style={{ flex: 1 }}>{r[1]}</Small></View>)}
          {d.patterns ? (
            <View style={{ backgroundColor: c.soft, borderRadius: 12, padding: 12, gap: 6 }}>
              <Small style={{ fontWeight: '700' }}>From your patterns</Small>
              {d.patterns.lines.length ? d.patterns.lines.map((x, i) => <Small key={i}>{x}</Small>) : <Small>No patterns for this part of your cycle yet.</Small>}
              <Btn kind="text" small title={d.patterns.label} onPress={() => app.go(d.patterns.href)} />
            </View>
          ) : null}
          <Small muted><Text style={{ fontWeight: '700' }}>Why:</Text> {d.why}</Small>
        </View>
      ) : null}
    </Card>
  ));
}

// ---------- Your patterns ----------
function Bar({ pct, color }) {
  const c = useColors();
  return <View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: c.soft, overflow: 'hidden' }}><View style={{ width: Math.max(2, pct) + '%', height: 10, backgroundColor: color }} /></View>;
}

function Patterns({ vm }) {
  const app = useApp(), c = useColors(), cy = vm.cycle;
  return (
    <>
      <Card>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {cy.stats.map((s) => (
            <View key={s.label} style={{ flex: 1, gap: 2 }}>
              <Small muted>{s.label}</Small>
              <T style={{ fontSize: 24, fontWeight: '700', color: c.plum }}>{s.value} <Text style={{ fontSize: 13, fontWeight: '500', color: c.muted }}>{s.unit}</Text></T>
              <Small muted>{s.note}</Small>
            </View>
          ))}
        </View>
        {cy.last.length ? (
          <>
            <Btn kind="text" small title={(cy.open ? 'Hide' : 'Show') + ' last ' + (cy.last.length === 1 ? 'cycle' : cy.last.length + ' cycles')} onPress={() => app.act('cyclesToggle')} />
            {cy.open ? (
              <>
                {cy.last.map((x) => <View key={x.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Small muted style={{ width: 52 }}>{x.label}</Small><Bar pct={x.pct} color={c.terra} /><Small style={{ fontWeight: '700', width: 56, textAlign: 'right' }}>{x.days} days</Small></View>)}
                <Small muted>Each bar is one cycle, from the first day of a period to the first day of the next.{cy.periods.length ? ' Periods: ' + cy.periods.join(', ') + ' days.' : ''}</Small>
              </>
            ) : null}
          </>
        ) : <Small muted>Log the first day of each period and your last cycles show up here.</Small>}
      </Card>
      {vm.health ? <HealthCard hc={vm.health} /> : null}
      {vm.progress ? (
        <Card>
          <H2>Still learning your patterns</H2>
          <Progress label="Cycles logged" n={vm.progress.cycles} of={3} />
          <Progress label="Habit days this cycle" n={vm.progress.habitDays} of={vm.progress.target} />
          <Small muted>Patterns need a few days with and without each habit in the same part of your cycle. About one full cycle of check-ins and daily habits is enough to start.</Small>
        </Card>
      ) : (
        <>
          {vm.helps.length ? <H2>What seems to help</H2> : null}
          {vm.helps.map((h) => (
            <Card key={h.label}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name={h.icon} size={22} color={c.priD} /></View>
                <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{h.label}</T><Small muted>{h.context}</Small></View>
              </View>
              <T style={{ fontSize: 15 }}>{h.summary}</T>
              {h.rows.map((r) => (
                <View key={r.name} style={{ gap: 4 }}>
                  {r.symptom ? <Small style={{ fontWeight: '700' }}>{r.symptom}</Small> : null}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Small style={{ width: 58 }}>With it</Small><Bar pct={r.on.pct} color={c.ok} /><Small style={{ width: 86 }}>{r.on.s} of {r.on.n} days</Small></View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Small style={{ width: 58 }}>Without</Small><Bar pct={r.off.pct} color={c.terra} /><Small style={{ width: 86 }}>{r.off.s} of {r.off.n} days</Small></View>
                </View>
              ))}
            </Card>
          ))}
          {vm.watch.length ? (
            <>
              <H2>Worth watching</H2>
              <Card>
                {vm.watch.map((w, i) => (
                  <View key={w.label} style={{ gap: 4, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, paddingTop: i ? 10 : 0 }}>
                    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><T style={{ flex: 1, fontWeight: '700' }}>{w.label}</T><Small style={{ fontWeight: '700', color: c.pri }}>{w.tag}</Small></View>
                    <Small>{w.text}</Small>
                    {w.details.map((d, j) => <Small key={j} muted>• {d}</Small>)}
                  </View>
                ))}
                <Small muted>These happened together in your logs. That doesn't prove one causes the other, but it may be worth noticing.</Small>
              </Card>
            </>
          ) : null}
        </>
      )}
      <Chips><Btn small kind="outline" title="Food and symptom log" onPress={() => app.go('#/report/food')} /><Btn small kind="outline" title="Habit log" onPress={() => app.go('#/report/habits')} /></Chips>
      <H2>Phase by phase</H2>
      <Card style={{ padding: 0, gap: 0 }}>
        {vm.phases.map((p, i) => (
          <Pressable key={p.id} accessibilityRole="button" onPress={() => app.go('#/insights/phase/' + p.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: pressed ? 0.8 : 1 })}>
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: phaseColors(c, p.id)[0] }} />
            <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{p.name}</T><Small muted>{p.line}</Small></View>
            <Icon name="right" size={20} color={c.priD} width={2} />
          </Pressable>
        ))}
      </Card>
    </>
  );
}

function Progress({ label, n, of }) {
  const c = useColors();
  return <View style={{ gap: 4 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Small style={{ fontWeight: '700' }}>{label}</Small><Small>{n} of {of}</Small></View><Bar pct={Math.round(n / of * 100)} color={c.pri} /></View>;
}

/** The health check dropdown (model/healthCheck.js). */
function HealthCard({ hc }) {
  const app = useApp(), c = useColors();
  const tone = { ok: ['#E3EFDD', '#2F5A23'], watch: ['#FBEBD0', '#7A4A06'], unknown: [c.soft, c.muted] };
  const Mark = ({ status, mark, size = 26 }) => <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: status === 'watch' ? '#C77D12' : tone[status][0], alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: status === 'watch' ? '#FFFFFF' : tone[status][1], fontWeight: '700' }}>{mark}</Text></View>;
  return (
    <Card style={{ gap: 0 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: hc.open }} onPress={() => app.act('healthToggle')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 }}>
        <View style={{ flex: 1 }}><H2 style={{ fontSize: 19 }}>Health check</H2><Small>{hc.sub}</Small></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: tone[hc.badge.status][0], borderRadius: 999, paddingVertical: 3, paddingLeft: 3, paddingRight: 10 }}>
          <Mark status={hc.badge.status} mark={hc.badge.mark} size={22} /><Text style={{ color: tone[hc.badge.status][1], fontWeight: '700', fontSize: 13 }}>{hc.badge.text}</Text>
        </View>
        <View style={{ transform: [{ rotate: hc.open ? '180deg' : '0deg' }] }}><Icon name="down" size={20} color={c.priD} width={2.2} /></View>
      </Pressable>
      {hc.open ? (
        <View style={{ gap: 0, paddingTop: 8 }}>
          <Small muted>From your last 6 periods.</Small>
          {hc.rows.map((r) => (
            <View key={r.name} style={{ flexDirection: 'row', gap: 10, paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.line }}>
              <Mark status={r.status} mark={r.mark} />
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><T style={{ fontWeight: '700', flex: 1 }}>{r.name}</T><View style={{ backgroundColor: tone[r.status][0], borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}><Text style={{ fontSize: 12, fontWeight: '700', color: tone[r.status][1] }}>{r.tag}</Text></View></View>
                <Small>{r.text}</Small>
              </View>
            </View>
          ))}
          <Small muted>Based only on what you've logged. Not a diagnosis.</Small>
          <Btn kind="text" small title="Open the report for your doctor" onPress={() => app.go('#/report')} />
        </View>
      ) : null}
    </Card>
  );
}

// ---------- One phase ----------
export function PhaseScreen({ id }) {
  const app = useApp(), c = useColors(), router = useRouter();
  if (!app.ctx || !app.ctx.me) return null;
  const r = app.presenters.insights.model(app.ctx, { a: 'phase', b: id });
  if (r.kind !== 'phase') return <InsightsScreen />;
  const vm = r.vm, col = phaseColors(c, vm.id);
  const tips = (list, ok) => list.map((t) => (
    <View key={t.label} style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: ok ? c.okSoft : c.rose, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: ok ? c.ok : c.pri, fontWeight: '800' }}>{ok ? '✓' : '–'}</Text></View>
      <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{t.label}</T><Small muted>{t.text}</Small></View>
    </View>
  ));
  return (
    <Screen>
      <View style={{ backgroundColor: col[1], borderRadius: 18, padding: 16, gap: 6 }}>
        <Btn kind="text" small icon="left" title="Your patterns" onPress={() => (router.canGoBack() ? router.back() : app.go('#/insights/patterns'))} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: col[0] }} /><H1 style={{ fontSize: 24 }}>{vm.name}</H1></View>
        {vm.when ? <T>{vm.when.charAt(0).toUpperCase() + vm.when.slice(1)}</T> : null}
      </View>
      <Card>
        <H2>What you usually log</H2>
        {vm.usual.length ? (
          <>
            {vm.usual.map((u) => <View key={u.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Small style={{ width: 110 }}>{u.name}</Small><Bar pct={u.pct} color={col[0]} /><Small style={{ fontWeight: '700', width: 40, textAlign: 'right' }}>{u.pct}%</Small></View>)}
            <Small muted>Share of the {vm.days} days you checked in during this phase.</Small>
          </>
        ) : <Small muted>Nothing logged in this phase yet. Check-ins on these days fill this in.</Small>}
      </Card>
      <Card><H2>Try more of</H2>{vm.more.length ? tips(vm.more, true) : <Small muted>No helpful patterns found for this phase yet.</Small>}</Card>
      <Card><H2>Try less of</H2>{vm.less.length ? tips(vm.less, false) : <Small muted>Nothing stands out for this phase yet.</Small>}</Card>
      <Btn kind="text" small title="Learn about this phase in the Library" onPress={() => app.go(vm.article)} />
      <Note>{AI_LINE}</Note>
    </Screen>
  );
}

// ---------- Pain ----------
function PainTab({ vm, setRoute }) {
  const app = useApp(), c = useColors(), data = vm.pain, p = data.vm;
  if (p.off) {
    return <Card><H2>Pain tracker is off</H2><Small muted>Turn it on in Profile to log pain and see when it usually peaks. It stays private.</Small><Btn small kind="outline" title="Go to Profile" style={{ alignSelf: 'flex-start' }} onPress={() => app.go('#/profile')} /></Card>;
  }
  return (
    <>
      <Chips>
        <Chip small on={data.view === 'day'} label="By hour" onPress={() => setRoute('pain')} />
        <Chip small on={data.view === 'month'} label="Month" onPress={() => setRoute('pain', 'month')} />
      </Chips>
      {data.view === 'month' ? <PainMonth m={p} /> : (
        <>
          {p.todayPeak ? (
            <Card>
              <H2>Today's worst pain</H2>
              {p.todayPeak.level != null ? <BigLevel level={p.todayPeak.level} word={p.todayPeak.word} hint="The worst it got today" /> : <Small muted>Not logged yet. Your daily check-in asks for it: one number, the worst it got today.</Small>}
              <Btn title={p.todayPeak.label} onPress={() => app.act('openPain')} />
            </Card>
          ) : null}
          {p.today ? (
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}><H2 style={{ flex: 1 }}>{p.today.title}</H2><Small muted>Now {p.today.nowLabel}</Small></View>
              <Readout id="today" r={p.today.read} />
              <PainChart c={p.today.chart} />
              <Legend items={p.today.legend} />
              <Small muted>Tap the chart or use the arrows to read any hour.</Small>
              {p.today.compare ? <T style={{ fontSize: 15, fontWeight: '600' }}>{p.today.compare}</T> : null}
              {p.today.canLog ? <Btn title="Log pain now" onPress={() => app.act('openPain')} /> : null}
            </Card>
          ) : null}
          {p.learning ? (
            <Card>
              <H2>Learning your pain pattern</H2>
              <Small muted>Patterns show after {p.learning.needed} periods with pain logged on at least {p.learning.minDays} days each, {p.learning.minHours} or more hours a day. You don't have to log every hour.</Small>
              <Progress label="Periods counted" n={p.learning.counted} of={p.learning.needed} />
              {p.learning.thisPeriod ? <Small muted>{p.learning.thisPeriod}</Small> : null}
            </Card>
          ) : null}
          {p.usual ? (
            <Card>
              <H2>Your usual period pain by hour</H2>
              <Small muted>{p.usual.sub}</Small>
              <Chips>{p.usual.chips.map((x) => <Chip key={x.key} small on={x.on} label={x.label} onPress={() => app.act('painDay', { 'data-v': x.key })} />)}</Chips>
              <Readout id="usual" r={p.usual.read} />
              <PainChart c={p.usual.chart} />
              <Legend items={p.usual.legend} />
              {p.usual.peak ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <PeakLow title="Usual peak" dot={c.plum} v={p.usual.peak} />
                  <PeakLow title="Usual low" ring={c.ok} v={p.usual.low} />
                </View>
              ) : null}
            </Card>
          ) : null}
          {p.coming ? (
            <Card>
              <H2>Coming up</H2>
              {p.coming.length ? p.coming.map((d, i) => (
                <View key={i} style={{ flexDirection: 'row', gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, paddingTop: i ? 10 : 0 }}>
                  <View style={{ width: 96 }}><T style={{ fontWeight: '700', fontSize: 15 }}>{d.when}</T><Small muted>{d.label}</Small></View>
                  <View style={{ flex: 1, gap: 4 }}><Small>{d.text}</Small><Spark hours={d.hours} /></View>
                </View>
              )) : <Small muted>Nothing above mild expected in the next 7 days.</Small>}
            </Card>
          ) : null}
        </>
      )}
    </>
  );
}

export function BigLevel({ level, word, hint }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Text style={{ fontSize: 48, fontWeight: '800', color: level == null ? c.chipline : c.plum, minWidth: 56, textAlign: 'center' }}>{level == null ? '–' : level}</Text>
      <View style={{ flex: 1 }}><T style={{ fontWeight: '700', fontSize: 18 }}>{word}</T><Small muted>{hint}</Small></View>
    </View>
  );
}

function Readout({ id, r }) {
  const app = useApp(), c = useColors();
  if (!r) return null;
  const step = (d, icon, label) => <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => app.act('painHourStep', { 'data-c': id, 'data-d': d })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={18} width={2.2} /></Pressable>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.soft, borderRadius: 14, padding: 6 }}>
      {step(-1, 'left', 'Previous hour')}
      <View accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: 'center', gap: 1 }}>
        <T style={{ fontSize: 20, fontWeight: '700' }}>{r.when}</T>
        <T style={{ fontSize: 15, textAlign: 'center' }}>{r.text}</T>
        {r.sub ? <Small style={{ color: c.sandMuted, textAlign: 'center' }}>{r.sub}</Small> : null}
      </View>
      {step(1, 'right', 'Next hour')}
    </View>
  );
}

function Legend({ items }) {
  const c = useColors();
  const key = (cls) => {
    if (cls === 'pc-key-line') return <View style={{ width: 16, height: 3, borderRadius: 2, backgroundColor: c.pri }} />;
    if (cls === 'pc-key-assumed') return <View style={{ width: 16, borderTopWidth: 3, borderStyle: 'dotted', borderColor: c.pri }} />;
    if (cls === 'pc-key-ref') return <View style={{ width: 16, borderTopWidth: 2, borderStyle: 'dashed', borderColor: c.terra }} />;
    return <View style={{ width: 16, height: 10, borderRadius: 2, backgroundColor: c.terra, opacity: 0.4 }} />;
  };
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{items.map(([cls, t]) => <View key={cls} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{key(cls)}<Small muted>{t}</Small></View>)}</View>;
}

function PeakLow({ title, dot, ring, v }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.soft, borderRadius: 12, padding: 10, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot || 'transparent', borderWidth: ring ? 2.5 : 0, borderColor: ring }} /><Small muted>{title}</Small></View>
      <T style={{ fontWeight: '700', fontSize: 15 }}>{v.when}</T>
      <Small>{v.level}</Small>
    </View>
  );
}

function PainMonth({ m }) {
  const app = useApp(), c = useColors();
  const fill = (cell) => (cell.level == null ? 'transparent' : cell.band === 3 ? c.pain3 : cell.band === 2 ? c.pain2 : cell.band === 1 ? c.pain1 : c.soft);
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => app.act('painMonth', { 'data-d': -1 })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="left" size={18} width={2.2} /></Pressable>
        <H2 style={{ flex: 1, textAlign: 'center' }}>{m.title}</H2>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={!m.canNext} onPress={() => app.act('painMonth', { 'data-d': 1 })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: m.canNext ? 1 : 0.3 }}><Icon name="right" size={18} width={2.2} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row' }}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <Text key={i} style={{ width: '14.28%', textAlign: 'center', color: c.muted, fontSize: 12, fontWeight: '700' }}>{d}</Text>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {m.cells.map((cell, i) => {
          if (!cell) return <View key={'e' + i} style={{ width: '14.28%', height: 54 }} />;
          const inner = (
            <View style={{ flex: 1, margin: 2, borderRadius: 10, backgroundColor: fill(cell), borderWidth: cell.today ? 2.5 : cell.level == null ? 1 : 0, borderColor: cell.today ? c.plum : c.line, alignItems: 'center', justifyContent: 'center', opacity: cell.future ? 0.45 : 1 }}>
              <Text style={{ position: 'absolute', top: 2, left: 5, fontSize: 10, color: cell.band === 3 ? c.onPain3 : c.muted }}>{cell.n}</Text>
              {cell.level != null ? <Text style={{ fontSize: 17, fontWeight: '700', marginTop: 8, color: cell.band === 3 ? c.onPain3 : c.ink }}>{cell.level}</Text> : null}
              {cell.hourly ? <Text style={{ position: 'absolute', top: 1, right: 4, fontSize: 9, color: cell.band === 3 ? c.onPain3 : c.muted }}>◷</Text> : null}
              {cell.period ? <View style={{ position: 'absolute', left: 6, right: 6, bottom: 3, height: 3, borderRadius: 2, backgroundColor: c.phPeriod }} /> : null}
            </View>
          );
          return (
            <View key={cell.day} style={{ width: '14.28%', height: 54 }}>
              {cell.tappable ? <Pressable accessibilityRole="button" accessibilityLabel={cell.aria} style={{ flex: 1 }} onPress={() => app.act('openPain', { 'data-day': cell.day })}>{inner}</Pressable>
                : <View accessible accessibilityLabel={cell.aria} style={{ flex: 1 }}>{inner}</View>}
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {[[c.pain1, 'Mild 1–3'], [c.pain2, 'Moderate 4–6'], [c.pain3, 'Severe 7–10']].map(([col, t]) => <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 14, height: 12, borderRadius: 3, backgroundColor: col }} /><Small muted>{t}</Small></View>)}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 14, height: 3, backgroundColor: c.phPeriod }} /><Small muted>Period day</Small></View>
        <Small muted>◷ Logged by the hour</Small>
      </View>
      {m.lines.length ? m.lines.map((l, i) => <T key={i} style={{ fontSize: 15 }}>{l}</T>) : <Small muted>Nothing logged this month.</Small>}
      <Small muted>{m.hint} Numbers are the worst pain that day.</Small>
    </Card>
  );
}
