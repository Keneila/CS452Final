/* Building blocks for every phone screen: the React Native versions of ../src/view/components.js.
   Icons reuse the website's SVG paths (I), so both look the same. */
import { View, Pressable, TextInput, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import { Text } from './Text';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { I, CONNECT_STEPS, INVITE_STEPS } from '../../src/view/components.js';
import { relShort } from '../../src/util/dates.js';
import { firstName } from '../../src/util/names.js';
import { useApp, useColors } from './core/AppContext';
import { apiBase } from './core/config';

export { CONNECT_STEPS, INVITE_STEPS };

/** Icons the phone uses that aren't in the website's I (the website draws these inline). */
const EXTRA = { pulse: '<path d="M3 12h4l2-5 4 10 2-5h6"></path>' };

export function Icon({ name, size = 22, color, width = 1.8 }) {
  const c = useColors();
  const xml = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || c.ink) + '" stroke-width="' + width + '" stroke-linecap="round" stroke-linejoin="round">' + (I[name] || EXTRA[name] || '') + '</svg>';
  return <SvgXml xml={xml} width={size} height={size} />;
}

// ---------- Text ----------
export function T({ style, children, ...rest }) { const c = useColors(); return <Text style={[{ color: c.ink, fontSize: 16, lineHeight: 22 }, style]} {...rest}>{children}</Text>; }
export function H1({ children, style }) { const c = useColors(); return <T accessibilityRole="header" style={[{ fontSize: 26, lineHeight: 32, fontWeight: '700', color: c.plum }, style]}>{children}</T>; }
export function H2({ children, style, ...rest }) { const c = useColors(); return <T accessibilityRole="header" style={[{ fontSize: 18, lineHeight: 24, fontWeight: '700', color: c.plum }, style]} {...rest}>{children}</T>; }
export function Sub({ children, style }) { const c = useColors(); return <T style={[{ fontSize: 15, color: c.muted }, style]}>{children}</T>; }
export function Small({ children, style, muted, ...rest }) { const c = useColors(); return <T style={[{ fontSize: 13, lineHeight: 19 }, muted && { color: c.muted }, style]} {...rest}>{children}</T>; }
export function Eyebrow({ children }) { const c = useColors(); return <T style={{ fontSize: 12, fontWeight: '700', letterSpacing: 1, color: c.muted }}>{children}</T>; }
/** While developing: where the app looked for the server, under a "can't reach" message. */
export function ServerHint({ err }) {
  if (!__DEV__ || !/reach/i.test(String(err || ''))) return null;
  return <Small muted>Development: looking for the server at {apiBase().replace(/\/api$/, '')}. Is `npm start` running, on the same Wi-Fi?</Small>;
}

export function Err({ children }) { const c = useColors(); return children ? <T accessibilityRole="alert" style={{ color: c.pri, fontWeight: '600', fontSize: 14 }}>{children}</T> : null; }

/** Text with the website's <b>/<strong> tags shown as bold and other tags removed (for shared strings like CONNECT_STEPS). */
export function Rich({ html, style }) {
  const parts = String(html || '').split(/(<b>.*?<\/b>|<strong>.*?<\/strong>)/g).filter(Boolean);
  return <T style={style}>{parts.map((p, i) => { const m = /^<(b|strong)>(.*)<\/\1>$/.exec(p); return m ? <Text key={i} style={{ fontWeight: '700' }}>{m[2].replace(/<[^>]+>/g, '')}</Text> : p.replace(/<[^>]+>/g, ''); })}</T>;
}

// ---------- Controls ----------
/** kind: 'primary' | 'outline' | 'ghost' | 'text' */
export function Btn({ title, onPress, kind = 'primary', small, disabled, busy, icon, style, label }) {
  const c = useColors();
  const bg = kind === 'primary' ? c.pri : kind === 'outline' ? c.card : 'transparent';
  const fg = kind === 'primary' ? c.onPri : c.pri;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label || title} accessibilityState={{ disabled: !!(disabled || busy) }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [{ minHeight: small ? 40 : 50, paddingHorizontal: kind === 'text' ? 0 : small ? 14 : 20, borderRadius: small ? 12 : 16, backgroundColor: bg, borderWidth: kind === 'outline' ? 1.5 : 0, borderColor: c.chipline, flexDirection: 'row', alignItems: 'center', justifyContent: kind === 'text' ? 'flex-start' : 'center', gap: 6, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={16} color={fg} width={2} /> : null}
      <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 14 : 16 }}>{title}</Text>
    </Pressable>
  );
}

/** A pill to pick or toggle; tile makes it a bigger, equal-width box. */
export function Chip({ on, label, onPress, tile, small }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={({ pressed }) => [{ minHeight: tile ? 52 : small ? 36 : 44, paddingHorizontal: small ? 12 : 16, borderRadius: tile ? 14 : 999, borderWidth: 1.5, borderColor: on ? c.pri : c.chipline, backgroundColor: on ? c.pri : c.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 }, tile && { flex: 1 }]}>
      <Text style={{ color: on ? c.onPri : c.ink, fontWeight: '600', fontSize: small ? 13 : 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Chips({ children, style }) { return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, style]}>{children}</View>; }

export function Field({ style, ...props }) {
  const c = useColors();
  return <TextInput placeholderTextColor={c.muted} style={[{ minHeight: 50, borderWidth: 1.5, borderColor: c.chipline, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, fontFamily: 'Figtree_400Regular', color: c.ink, backgroundColor: c.card }, style]} {...props} />;
}

export function Label({ children }) { return <T style={{ fontSize: 16, fontWeight: '700' }}>{children}</T>; }

// ---------- Layout ----------
/** A scrolling screen with the safe-area top inset and the app's background. */
export function Screen({ children, scrollRef, contentStyle }) {
  const c = useColors(), insets = useSafeAreaInsets();
  return (
    <ScrollView ref={scrollRef} style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={[{ paddingTop: insets.top + 16, paddingHorizontal: 16, paddingBottom: 32, gap: 14 }, contentStyle]} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }) {
  const c = useColors();
  return <View style={[{ backgroundColor: c.card, borderRadius: 18, borderWidth: 1, borderColor: c.line, padding: 16, gap: 10 }, style]}>{children}</View>;
}

export function Note({ children, icon = 'info' }) {
  const c = useColors();
  return (
    <View accessibilityRole="text" style={{ flexDirection: 'row', gap: 10, padding: 14, borderRadius: 14, backgroundColor: c.soft, borderWidth: 1, borderColor: c.peach2 }}>
      <Icon name={icon} size={18} color={c.pri} width={2} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <Small>{children}</Small> : children}</View>
    </View>
  );
}

export const AI_NOTE = 'AI can make mistakes. These are estimates from cycle research and logged data, not medical advice. Talk to a doctor about any health concerns.';

export function Tag({ children }) {
  const c = useColors();
  return <View style={{ alignSelf: 'flex-start', backgroundColor: c.soft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ color: c.plum, fontSize: 12, fontWeight: '700' }}>{children}</Text></View>;
}

/** Label / value row with an optional "See more" button. */
export function Row({ label, value, onMore }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.line }}>
      <View style={{ flex: 1, gap: 2 }}><Small muted>{label}</Small><T style={{ fontWeight: '600' }}>{value}</T></View>
      {onMore ? <Pressable accessibilityRole="button" accessibilityLabel={'See more about ' + label} onPress={onMore} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center' }}><Text style={{ color: c.pri, fontWeight: '600', fontSize: 14 }}>See more</Text><Icon name="right" size={16} color={c.pri} width={2} /></Pressable> : null}
    </View>
  );
}

/** An expandable section whose open state lives in app.ui.openDetails[key], like the website's <details data-open>. */
export function Details({ id, title, children }) {
  const app = useApp(), c = useColors(), open = !!app.ui.openDetails[id];
  return (
    <View style={{ borderRadius: 14, backgroundColor: c.soft, overflow: 'hidden' }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => { app.ui.openDetails[id] = !open; app.redraw(); }} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 }}>
        <T style={{ flex: 1, fontWeight: '600', fontSize: 15 }}>{title}</T>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><Icon name="down" size={18} color={c.pri} width={2.2} /></View>
      </Pressable>
      {open ? <View style={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}>{children}</View> : null}
    </View>
  );
}

export function Steps({ list }) {
  const c = useColors();
  return (
    <View style={{ gap: 10 }}>
      {list.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.pri, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: c.onPri, fontWeight: '700', fontSize: 13 }}>{i + 1}</Text></View>
          <Rich html={t} style={{ flex: 1, fontSize: 14, lineHeight: 20 }} />
        </View>
      ))}
    </View>
  );
}

/** "Viewing X's cycle", from viewingPillModel(); tapping moves to the next connected person. */
export function ViewingPill({ p }) {
  const app = useApp(), c = useColors();
  if (!p) return null;
  const who = p.own ? 'your cycle' : p.name + '\'s cycle';
  const inner = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', backgroundColor: c.soft, borderRadius: 999, paddingHorizontal: 12, minHeight: 36 }}>
      <Icon name="people" size={16} color={c.plum} width={2} />
      <Text style={{ color: c.plum, fontWeight: '600', fontSize: 14 }}>Viewing {who}{p.rel && p.rel !== 'Other' ? ' · as their ' + p.rel.toLowerCase() : ''}</Text>
      {p.count > 1 ? <Text style={{ color: c.pri, fontWeight: '700', fontSize: 13 }}>{p.index + 1}/{p.count}</Text> : null}
    </View>
  );
  if (p.count < 2) return inner;
  return <Pressable accessibilityRole="button" accessibilityLabel={'Viewing ' + who + '. Switch to ' + p.nextName} onPress={() => app.act('cycleView')}>{inner}</Pressable>;
}

/** Where a supporter's request stands (see reqTracker in ../src/view/components.js). */
export function ReqTracker({ l }) {
  const app = useApp(), c = useColors(), nm = firstName({ name: l.ownerName }), st = l.status;
  const msg = st === 'approved' ? nm + ' approved your request. You can now see their estimated cycle.' : st === 'declined' ? nm + ' declined your request. You can ask them about it, or send a new request later.' : 'Your request was delivered. It stays here until ' + nm + ' approves or declines it. Sent ' + relShort(l.at) + '.';
  const stages = [['Request sent', true, false], [st === 'approved' ? 'Approved' : st === 'declined' ? 'Declined' : 'Waiting for ' + nm + '\'s answer', st !== 'pending', st === 'declined']];
  return (
    <Card style={{ backgroundColor: st === 'declined' ? c.rose : st === 'approved' ? c.okSoft : c.soft }}>
      <T style={{ fontWeight: '700' }}>{(st === 'approved' ? 'Connected with ' : st === 'declined' ? 'Request declined by ' : 'Request to connect with ') + l.ownerName}</T>
      {stages.map(([text, done, bad], i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: done ? (bad ? c.pri : c.ok) : c.line, alignItems: 'center', justifyContent: 'center' }}>{done ? <Icon name={bad ? 'close' : 'check'} size={12} color={c.onPri} width={3} /> : null}</View>
          <Small>{text + (done ? '' : ' (not yet)')}</Small>
        </View>
      ))}
      <Small muted>{msg}</Small>
      {st === 'approved' ? <Chips><Btn small title={'View ' + nm + '\'s cycle'} onPress={() => app.act('reqView', { 'data-id': l.owner })} /><Btn small kind="ghost" title="Got it" onPress={() => app.act('reqAck', { 'data-id': l.owner })} /></Chips>
        : <Btn small kind={st === 'declined' ? 'ghost' : 'text'} title={st === 'declined' ? 'Dismiss' : 'Cancel request'} onPress={() => app.act('linkLeave', { 'data-id': l.owner })} />}
    </Card>
  );
}

/** Symptom chips for one connection (see symptomChooser in ../src/view/components.js). */
export function SymptomChooser({ share, id, name, act, detailsKey, intro }) {
  const app = useApp();
  if (!share.sees) return <Small muted>{name} won't get symptom estimates. They aren't part of what this relationship sees.</Small>;
  const n = share.items.filter((x) => x.on).length;
  return (
    <Details id={detailsKey} title={'Symptoms ' + name + ' may see coming (' + n + ' selected)'}>
      {intro ? <Small muted>{intro}</Small> : null}
      <Chips>{share.items.map((x) => <Chip key={x.name} small on={x.on} label={x.name} onPress={() => app.act(act, { 'data-id': id, 'data-v': x.name })} />)}</Chips>
    </Details>
  );
}

/** Screen for a supporter who isn't connected to anyone yet (noSubject on the website). */
export function NoSubject() {
  const app = useApp(), c = useColors(), reqs = app.ctx.openRequests, pend = reqs.some((l) => l.status === 'pending');
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 12 }}>
        <Icon name="people" size={48} color={c.pri} width={1.6} />
        <H1 style={{ textAlign: 'center' }}>{pend ? 'Almost there' : 'No one connected yet'}</H1>
        <Sub style={{ textAlign: 'center' }}>{pend ? 'Your request is on its way. Once it\'s approved, their estimated cycle shows up here.' : 'Connect with the person you\'re supporting to see their estimated cycle and tips on how to help.'}</Sub>
      </View>
      {reqs.map((l) => <ReqTracker key={l.owner} l={l} />)}
      <Card><H2>How connecting works</H2><Steps list={CONNECT_STEPS} /><Btn title={reqs.length ? 'Connect with someone else' : 'Enter an invite code'} onPress={() => app.go('#/profile')} /></Card>
    </Screen>
  );
}

export const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 8 } });
