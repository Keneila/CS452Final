/* Root of the phone app: starts everything (ui/core/AppContext.js boot), then shows the screens
   with the overlays on top: sign-up, sheets, dialogs, toast, and the app lock. */
import { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { FONTS } from '../ui/Text';
import { AppCtx, boot, useApp, useColors } from '../ui/core/AppContext';
import { Overlays } from '../ui/screens/Overlays';
import { LockScreen, PrivacyCover } from '../ui/screens/Lock';

/** Opens the phone screen for a website route, e.g. '#/insights/pain/month' or '#/library/phases/menstrual'.
    Insights keeps which view is open (7 days, patterns, pain) in app.ui.insRoute, like the website's hash. */
export function openRoute(app, router, hash) {
  const [page, a, b] = String(hash || '').replace(/^#\/?/, '').split('/');
  if (page === 'insights' || page === 'forecast') {
    if (a === 'phase' && b) return router.navigate('/insights/phase/' + b);
    app.ui.insRoute = { a, b };
    app.redraw();
    return router.navigate('/insights');
  }
  if (page === 'library') return router.navigate('/library' + (a ? '/' + a : '') + (a && b ? '/' + b : ''));
  if (page === 'report') return router.push('/report/' + (a === 'food' || a === 'habits' ? a : 'doctor'));
  return router.navigate('/' + (['calendar', 'profile'].includes(page) ? page : 'today'));
}

export default function RootLayout() {
  const [app, setApp] = useState(null);
  const [err, setErr] = useState('');
  const [fontsReady, fontError] = useFonts(FONTS); // packaged with the app; on an error the system font is used
  useEffect(() => { boot().then(setApp, (e) => { console.error(e); setErr(String((e && e.message) || e)); }); }, []);
  if (err) {
    return <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#FFF6EE' }}><Text style={{ fontSize: 20, fontWeight: '700', color: '#5A1838' }}>{'The app couldn\'t start'}</Text><Text style={{ marginTop: 8, color: '#3B1F2B' }}>{err}</Text></View>;
  }
  if (!app || !(fontsReady || fontError)) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF6EE' }}><ActivityIndicator color="#A44849" /></View>;
  return <AppCtx.Provider value={app}><Shell /></AppCtx.Provider>;
}

function Shell() {
  const app = useApp(), c = useColors(), router = useRouter();
  useEffect(() => { app.setNavigator((hash) => openRoute(app, router, hash)); }, [app, router]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
      {/* Sheets and dialogs are native modals that would sit above the lock, so they wait until it's unlocked. */}
      {app.lock.locked || app.lock.covered ? null : <Overlays />}
      {app.lock.locked ? <LockScreen /> : app.lock.covered ? <PrivacyCover /> : null}
    </View>
  );
}
