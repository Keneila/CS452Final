/* The doctor report and the food and habit logs. The data comes from ReportPresenter, and the
   document itself is the website's (reportArticle etc. with reportStyles.js), so the PDF matches.
   The phone shows a short summary, then opens the system print preview ("Save as PDF" is one of its
   printers) or shares a PDF file. */
import { useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '../Text';
import { useRouter } from 'expo-router';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useApp, useColors } from '../core/AppContext';
import { Screen, T, H1, H2, Sub, Small, Btn, Card, Chip, Chips, Err } from '../components';
import { reportArticle, foodReportArticle, habitReportArticle } from '../../../src/view/ReportView.js';
import { reportDocument } from '../../../src/view/reportStyles.js';

const KINDS = {
  doctor: { title: 'Report for your doctor', file: 'menstrual-health-summary', intro: 'A summary of what you\'ve logged, to bring to an appointment.', model: 'model', article: reportArticle, range: 'reportRange' },
  food: { title: 'Food and symptom log', file: 'food-and-symptom-log', intro: 'Everything you ate and felt, day by day, with the patterns found between them.', model: 'foodModel', article: foodReportArticle, range: 'logRange' },
  habits: { title: 'Habit log', file: 'habit-log', intro: 'Your sleep, exercise and medicines next to how you felt, week by week and day by day.', model: 'habitModel', article: habitReportArticle, range: 'logRange' }
};

export function ReportScreen({ kind }) {
  const app = useApp(), c = useColors(), router = useRouter(), k = KINDS[kind];
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const vm = app.presenters.report[k.model](app.ctx);
  const html = () => reportDocument(k.title, k.article(vm));

  const run = async (what, fn) => {
    setBusy(what); setErr('');
    try { await fn(); } catch (e) { console.warn(e); setErr('That didn\'t work. Please try again.'); } finally { setBusy(''); }
  };
  const preview = () => run('print', () => Print.printAsync({ html: html() }));
  const share = () => run('share', async () => {
    const { uri } = await Print.printToFileAsync({ html: html() });
    if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available');
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: k.title });
  });

  return (
    <Screen>
      <Btn kind="text" small icon="left" title="Back" onPress={() => (router.canGoBack() ? router.back() : router.navigate('/profile'))} />
      {kind !== 'doctor' ? (
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: c.soft, borderRadius: 14, padding: 4, gap: 4 }}>
          {[['food', 'Food and symptoms'], ['habits', 'Habits']].map(([v, label]) => (
            <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: kind === v }} onPress={() => router.setParams({ kind: v })} style={{ flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: kind === v ? c.card : 'transparent' }}>
              <Text style={{ fontWeight: kind === v ? '700' : '600', color: kind === v ? c.plum : c.muted }}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <H1>{k.title}</H1>
      {vm.none ? <Sub>{vm.none}</Sub> : (
        <>
          <Sub>{k.intro} Preview it to print or save it as a PDF, or share the PDF straight away.</Sub>
          <Chips>{vm.ranges.map((r) => <Chip key={r.v} small on={r.on} label={r.label} onPress={() => app.act(k.range, { 'data-v': r.v })} />)}</Chips>
          <Card>
            <Small muted>{vm.covering}</Small>
            <T style={{ fontWeight: '600' }}>{vm.coverage}</T>
            {vm.discuss && vm.discuss.length ? (
              <View style={{ gap: 4 }}><H2 style={{ fontSize: 16 }}>Worth discussing</H2>{vm.discuss.map((d, i) => <Small key={i}><Text style={{ fontWeight: '700' }}>{d.title}</Text> {d.text}</Small>)}</View>
            ) : null}
            {vm.glance.map((g) => (
              <View key={g[0]} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8, gap: 2 }}>
                <Small muted>{g[0]}</Small><T style={{ fontSize: 15, fontWeight: '600' }}>{g[1]}</T>{g[2] ? <Small muted>{g[2]}</Small> : null}
              </View>
            ))}
          </Card>
          <Btn title="Preview, print or save as PDF" busy={busy === 'print'} disabled={!!busy} onPress={preview} />
          <Btn kind="outline" title="Share as a PDF" busy={busy === 'share'} disabled={!!busy} onPress={share} />
          <Err>{err}</Err>
          <Small muted>The PDF is made on this phone. Sharing it sends a copy wherever you choose, so only share it with people you trust.</Small>
          {kind === 'doctor' ? <Chips><Btn small kind="outline" title="Food and symptom log" onPress={() => router.setParams({ kind: 'food' })} /><Btn small kind="outline" title="Habit log" onPress={() => router.setParams({ kind: 'habits' })} /></Chips> : null}
        </>
      )}
    </Screen>
  );
}
