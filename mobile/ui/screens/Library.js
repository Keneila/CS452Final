/* Library: categories, one category's articles, or one article. The phone version of LibraryView,
   from LibraryPresenter.model(). The phone's back gesture moves back through the stack. */
import { View, Pressable, Linking } from 'react-native';
import { Text } from '../Text';
import { useRouter } from 'expo-router';
import { useApp, useColors } from '../core/AppContext';
import { Screen, T, H1, H2, Sub, Small, Btn, Card, Note, Icon } from '../components';

const BANDS = ['peach', 'terra', 'pri', 'peach2', 'priD'];

export function LibraryScreen({ cat, sub }) {
  const app = useApp(), c = useColors(), router = useRouter();
  if (!app.ctx || !app.ctx.me) return null;
  const vm = app.presenters.library.model(app.ctx, { a: cat, b: sub });
  const band = (i) => { const k = BANDS[i % BANDS.length]; return { bg: c[k], fg: k === 'pri' || k === 'priD' ? c.onPri : c.ink }; };

  if (!vm.cat) {
    return (
      <Screen>
        <H1>Library</H1>
        <Sub>{vm.supporterName ? 'Trusted info about cycles, so you can understand what ' + vm.supporterName + ' may be going through. Pick a topic to explore.' : 'Trusted info about cycles. Pick a topic to explore.'}</Sub>
        {vm.library.map((x, i) => (
          <Pressable key={x.id} accessibilityRole="button" onPress={() => router.push('/library/' + x.id)} style={({ pressed }) => ({ flexDirection: 'row', borderRadius: 18, overflow: 'hidden', backgroundColor: c.card, borderWidth: 1, borderColor: c.line, opacity: pressed ? 0.85 : 1 })}>
            <View style={{ width: 10, backgroundColor: band(i).bg }} />
            <View style={{ flex: 1, padding: 14, gap: 3 }}>
              <T style={{ fontWeight: '700', fontSize: 17 }}>{x.name}</T>
              <Small muted>{x.desc}</Small>
              <Small style={{ color: c.pri, fontWeight: '600' }}>{x.subs.length} topics</Small>
            </View>
          </Pressable>
        ))}
      </Screen>
    );
  }

  if (!vm.sub) {
    const b = band(vm.idx);
    return (
      <Screen>
        <BackLink label="Library" onPress={() => (router.canGoBack() ? router.back() : router.navigate('/library'))} />
        <View style={{ backgroundColor: b.bg, borderRadius: 18, padding: 18, gap: 6 }}>
          <Text accessibilityRole="header" style={{ color: b.fg, fontSize: 26, fontWeight: '700' }}>{vm.cat.name}</Text>
          <Text style={{ color: b.fg, fontSize: 15, lineHeight: 21 }}>{vm.cat.desc}</Text>
        </View>
        {vm.cat.subs.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" onPress={() => router.push('/library/' + vm.cat.id + '/' + x.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16, borderRadius: 16, backgroundColor: c.card, borderWidth: 1, borderColor: c.line, opacity: pressed ? 0.85 : 1 })}>
            <View style={{ flex: 1, gap: 3 }}><T style={{ fontWeight: '700' }}>{x.title}</T><Small muted>{x.summary}</Small></View>
            <Icon name="right" size={20} color={c.pri} width={2} />
          </Pressable>
        ))}
      </Screen>
    );
  }

  const s = vm.sub;
  return (
    <Screen>
      <BackLink label={vm.cat.name} onPress={() => (router.canGoBack() ? router.back() : router.navigate('/library/' + vm.cat.id))} />
      <H1>{s.title}</H1>
      {vm.supporterName ? <Small muted>Written for the person tracking their cycle. Where it says "you," think of {vm.supporterName}.</Small> : null}
      <T style={{ lineHeight: 24 }}>{s.overview}</T>
      <Card><H2>Key points</H2>{s.points.map((p, i) => <View key={i} style={{ flexDirection: 'row', gap: 8 }}><Text style={{ color: c.pri, fontSize: 16 }}>•</Text><T style={{ flex: 1, fontSize: 15 }}>{p}</T></View>)}</Card>
      <H2 style={{ fontSize: 16 }}>Learn more from trusted sources</H2>
      {s.sources.map((src) => <SourceLink key={src.url} src={src} />)}
      <Note>General information, not medical advice. Summaries may contain mistakes. Ask a doctor about your own health.</Note>
    </Screen>
  );
}

function BackLink({ label, onPress }) { return <Btn kind="text" small icon="left" title={label} onPress={onPress} />; }

/** A trusted source; opens in the phone's browser. */
export function SourceLink({ src }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="link" accessibilityHint="Opens in your browser" onPress={() => Linking.openURL(src.url)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ flex: 1 }}><T style={{ fontWeight: '600', fontSize: 15 }}>{src.name}</T><Small muted>{src.domain} · opens in your browser</Small></View>
      <Icon name="ext" size={18} color={c.pri} width={2} />
    </Pressable>
  );
}
