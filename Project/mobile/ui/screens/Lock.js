/* App lock screens (ui/core/appLock.js): the unlock screen, and a plain cover shown in the app
   switcher so a health app's content isn't visible there. */
import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp, useColors } from '../core/AppContext';
import { H1, Sub, Btn, Err, Icon } from '../components';

export function LockScreen() {
  const app = useApp(), c = useColors();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const unlock = async () => { setBusy(true); setErr(''); try { const e = await app.lock.unlock(); setErr(e === 'Cancelled.' ? '' : e); } finally { setBusy(false); } };
  useEffect(() => { unlock(); }, []); // ask right away when the app opens
  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 }]}>
      <Icon name="lock" size={48} color={c.pri} width={1.8} />
      <H1 style={{ textAlign: 'center' }}>Menstrual Manager is locked</H1>
      <Sub style={{ textAlign: 'center' }}>Unlock with Face ID, your fingerprint or your phone's passcode.</Sub>
      <Btn title="Unlock" busy={busy} onPress={unlock} style={{ alignSelf: 'stretch' }} />
      <Err>{err}</Err>
    </View>
  );
}

export function PrivacyCover() {
  const c = useColors();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }]}>
      <Icon name="lock" size={48} color={c.pri} width={1.8} />
    </View>
  );
}
