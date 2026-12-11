/* The 24-hour pain chart: the phone version of painChart in ../src/view/PainView.js, with the same
   geometry and meaning. x is midnight to midnight; y is 0-10, shown as Mild / Moderate / Severe bands.
   Tapping an hour selects it (the readout above the chart, from PainPresenter, says what it is).
   c = { id, act, aria, band, ref, main, dots, peak, low, sel, now, start } (see painChart) */
import { View } from 'react-native';
import Svg, { Rect, Path, Line, Circle, Text as SvgText } from 'react-native-svg';
import { useApp, useColors } from '../core/AppContext';

const W = 358, H = 284, L = 10, R = 348, PW = R - L, TOP = 22, BOT = 222, UNIT = (BOT - TOP) / 10;
const hx = (h) => +(L + h * PW / 24).toFixed(1);
const cx = (h) => hx(h + 0.5);
const Y = (v) => +(BOT - v * UNIT).toFixed(1);
const AXIS = [[0, '12 AM', 'start'], [6, '6 AM', 'middle'], [12, 'Noon', 'middle'], [18, '6 PM', 'middle'], [24, '12 AM', 'end']];
const PARTS = [['Night', 0, 6], ['Morning', 6, 12], ['Afternoon', 12, 18], ['Evening', 18, 24]];
const BANDS = [['SEVERE 7–10', 10, 6.5, 'sev'], ['MODERATE 4–6', 6.5, 3.5, 'mod'], ['MILD 1–3', 3.5, 0, 'mild']];

/** Runs of consecutive hours that have a value. */
function runs(items) {
  const out = [];
  let cur = null;
  items.forEach((x, h) => { if (x) { if (!cur) out.push((cur = [])); cur.push(h); } else cur = null; });
  return out;
}

export function PainChart({ c: chart }) {
  const app = useApp(), c = useColors();
  const bandFill = { sev: c.rose, mod: c.soft, mild: 'transparent' };
  const segs = (items, ref) => {
    const out = [];
    runs(items).forEach((r) => {
      for (let i = 1; i < r.length; i++) {
        const a = r[i - 1], b = r[i], assumed = items[b].assumed;
        out.push(<Path key={(ref ? 'r' : 'm') + b} d={'M' + cx(a) + ' ' + Y(items[a].level) + ' L' + cx(b) + ' ' + Y(items[b].level)} fill="none"
          stroke={ref ? c.terra : c.pri} strokeWidth={ref ? 2 : assumed ? 3 : 3.5} strokeLinecap="round" opacity={assumed ? (ref ? 0.6 : 0.8) : 1}
          strokeDasharray={ref ? '4 4' : assumed ? '0.1 6' : undefined} />);
      }
    });
    return out;
  };
  const tap = (h) => app.act(chart.act, { 'data-c': chart.id, 'data-h': h });
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={chart.aria} style={{ width: '100%', aspectRatio: W / H }}>
      <Svg width="100%" height="100%" viewBox={'0 0 ' + W + ' ' + H}>
        {BANDS.map(([name, top, bot, k]) => [
          <Rect key={k} x={L} y={Y(top)} width={PW} height={Y(bot) - Y(top)} fill={bandFill[k]} opacity={k === 'mod' ? 0.7 : 1} />,
          <SvgText key={k + 't'} x={L + 6} y={Y(top) + 14} fill={c.sandMuted} fontSize={11} fontFamily="Figtree_700Bold">{name}</SvgText>
        ])}
        <Line x1={L} x2={R} y1={BOT} y2={BOT} stroke={c.chipline} strokeWidth={1.2} />
        {chart.sel != null ? <Rect x={hx(chart.sel)} y={TOP} width={hx(1) - hx(0)} height={BOT - TOP} fill={c.pri} opacity={0.12} /> : null}
        {chart.start ? [
          <Line key="sl" x1={hx(chart.start.hour)} x2={hx(chart.start.hour)} y1={TOP} y2={BOT} stroke={c.phPeriod} strokeWidth={1.5} strokeDasharray="5 3" />,
          <SvgText key="st" x={hx(chart.start.hour) + (chart.start.hour > 18 ? -3 : 3)} y={TOP - 7} textAnchor={chart.start.hour > 18 ? 'end' : 'start'} fill={c.plum} fontSize={12} fontFamily="Figtree_700Bold">{chart.start.label}</SvgText>
        ] : null}
        {chart.band ? runs(chart.band).map((r) => {
          const up = r.map((h, i) => (i ? 'L' : 'M') + cx(h) + ' ' + Y(chart.band[h].high)).join(' ');
          const down = r.slice().reverse().map((h) => 'L' + cx(h) + ' ' + Y(chart.band[h].low)).join(' ');
          return <Path key={'b' + r[0]} d={up + ' ' + down + ' Z'} fill={c.terra} opacity={0.3} />;
        }) : null}
        {chart.ref ? segs(chart.ref, true) : null}
        {chart.main ? segs(chart.main, false) : null}
        {chart.main ? chart.main.map((x, h) => {
          if (!x) return null;
          const lone = runs(chart.main).some((r) => r.length === 1 && r[0] === h);
          if (chart.dots ? x.assumed : !lone) return null;
          return <Circle key={'d' + h} cx={cx(h)} cy={Y(x.level)} r={chart.dots ? 4 : 3.5} fill={c.pri} stroke={c.card} strokeWidth={1.5} />;
        }) : null}
        {chart.peak ? <Circle cx={cx(chart.peak.hour)} cy={Y(chart.peak.level)} r={6} fill={c.plum} stroke={c.card} strokeWidth={2} /> : null}
        {chart.low ? <Circle cx={cx(chart.low.hour)} cy={Y(chart.low.level)} r={6} fill={c.card} stroke={c.ok} strokeWidth={2.5} /> : null}
        {chart.sel != null && chart.main && chart.main[chart.sel] ? <Circle cx={cx(chart.sel)} cy={Y(chart.main[chart.sel].level)} r={7} fill={c.pri} stroke={c.card} strokeWidth={2.5} /> : null}
        {chart.now != null ? [
          <Line key="nl" x1={hx(chart.now)} x2={hx(chart.now)} y1={TOP} y2={BOT} stroke={c.plum} strokeWidth={1.5} />,
          <SvgText key="nt" x={hx(chart.now)} y={TOP - 7} textAnchor={chart.now < 1.5 ? 'start' : chart.now > 22.5 ? 'end' : 'middle'} fill={c.plum} fontSize={12} fontFamily="Figtree_700Bold">Now</SvgText>
        ] : null}
        {Array.from({ length: 25 }, (_, h) => <Line key={'k' + h} x1={hx(h)} x2={hx(h)} y1={BOT} y2={BOT + (h % 6 ? 4 : 8)} stroke={c.muted} strokeWidth={1} />)}
        {AXIS.map(([h, t, anchor]) => <SvgText key={'a' + h} x={hx(h)} y={BOT + 22} textAnchor={anchor} fill={c.sandSub} fontSize={13} fontFamily="Figtree_600SemiBold">{t}</SvgText>)}
        {PARTS.map(([name, a, b], i) => [
          <Rect key={'p' + i} x={hx(a) + 1} y={BOT + 32} width={hx(b) - hx(a) - 2} height={24} rx={7} fill={i % 2 ? c.sandTile : c.soft} />,
          <SvgText key={'pt' + i} x={(hx(a) + hx(b)) / 2} y={BOT + 48} textAnchor="middle" fill={c.sandSub} fontSize={12} fontFamily="Figtree_700Bold">{name}</SvgText>
        ])}
        {Array.from({ length: 24 }, (_, h) => <Rect key={'h' + h} x={hx(h)} y={0} width={hx(1) - hx(0)} height={BOT} fill="transparent" onPress={() => tap(h)} />)}
      </Svg>
    </View>
  );
}

/** A small line of a day's usual hours (the "Coming up" list). */
export function Spark({ hours }) {
  const c = useColors();
  const known = hours.map((x, h) => (x ? [h, x.level] : null)).filter(Boolean);
  if (known.length < 2) return null;
  const d = known.map(([h, v], i) => (i ? 'L' : 'M') + (h * 200 / 23).toFixed(1) + ' ' + (26 - v * 2.4).toFixed(1)).join(' ');
  return (
    <View style={{ width: '100%', aspectRatio: 200 / 28 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 200 28"><Path d={d} fill="none" stroke={c.pri} strokeWidth={2} strokeLinejoin="round" /><Line x1={0} x2={200} y1={27} y2={27} stroke={c.line} strokeWidth={1} /></Svg>
    </View>
  );
}
