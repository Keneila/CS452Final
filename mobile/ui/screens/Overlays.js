/* Everything drawn on top of the screens, driven by the same ui state as the website:
   sign-up (ui.ob), sheets (ui.sheet), dialogs (ui.dialog), the toast (ui.toast), and the strip
   shown while a beta account is offline. */
import { useState, useEffect } from 'react';
import { Modal, View, Pressable, ScrollView, KeyboardAvoidingView, Platform, Switch } from 'react-native';
import { Text } from '../Text';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useColors } from '../core/AppContext';
import { H2, Sub, Small, Btn, Field, Err, Icon, ServerHint } from '../components';
import { OnboardingScreen } from './Onboarding';
import { RestoreScreen } from './Restore';
import { CheckinSheet, HabitsSheet, Celebrate, PainSheet } from './Sheets';

export function Overlays() {
  const app = useApp(), ui = app.ui;
  const sheet = ui.sheet && app.ctx && app.ctx.me ? ui.sheet : null;
  return (
    <>
      <Modal visible={!!ui.ob} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => app.act(ui.ob && ui.ob.step > 0 ? 'obBack' : 'obCancel')}>
        {ui.ob ? <SafeAreaProvider><OnboardingScreen /></SafeAreaProvider> : null}
      </Modal>
      <Modal visible={!!ui.restore} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => { if (!ui.restore.busy) app.act('restoreCancel'); }}>
        {ui.restore ? <SafeAreaProvider><RestoreScreen /></SafeAreaProvider> : null}
      </Modal>
      <Modal visible={!!sheet} animationType="slide" presentationStyle={sheet && sheet.kind === 'celebrate' ? 'fullScreen' : 'pageSheet'} onRequestClose={() => app.act('sheetClose')}>
        {sheet ? <SafeAreaProvider><SheetFrame /></SafeAreaProvider> : null}
      </Modal>
      <Modal visible={!!ui.dialog} transparent animationType="fade" onRequestClose={() => { if (!ui.dialogBusy) app.act('dlgCancel'); }}>
        {ui.dialog ? <Dialog kind={ui.dialog} /> : null}
      </Modal>
      <Toast text={ui.toast} />
    </>
  );
}

function SheetFrame() {
  const app = useApp(), c = useColors(), insets = useSafeAreaInsets(), sh = app.ui.sheet;
  const [busy, setBusy] = useState(false);
  const pain = sh.kind === 'pain', vm = pain ? app.presenters.pain.sheetModel() : app.presenters.sheets.model(app.ctx);
  if (sh.kind === 'celebrate') return <Celebrate vm={vm} />;
  const checkin = sh.kind === 'checkin';
  const title = pain ? vm.title : checkin ? 'Daily check-in' : 'Daily Habits Check-in';
  const sub = pain ? vm.day : checkin ? vm.dayLong + (vm.isToday ? ' (today)' : '') : vm.sub;
  const save = async () => { setBusy(true); try { await app.act(pain ? 'painSave' : checkin ? 'ciSave' : 'hbSave'); } finally { setBusy(false); } };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16, paddingTop: Platform.OS === 'ios' ? 18 : Math.max(insets.top, 12), backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <View style={{ flex: 1 }}><H2 style={{ fontSize: 21 }}>{title}</H2><Small muted>{sub}</Small></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => app.act('sheetClose')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={20} width={2} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 22 }} keyboardShouldPersistTaps="handled">
        {pain ? <PainSheet vm={vm} /> : checkin ? <CheckinSheet vm={vm} /> : <HabitsSheet vm={vm} />}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12), gap: 8, backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line }}>
        <Err>{sh.err}</Err>
        <Btn title={pain ? vm.saveLabel : checkin ? (sh.isNew ? 'Save check-in' : 'Save changes') : 'Save habits'} busy={busy} onPress={save} />
        {pain && vm.existing ? <Btn kind="text" small title="Remove this entry" style={{ alignSelf: 'center' }} onPress={() => app.act('painRemove')} /> : null}
        {!pain && !checkin ? <Small muted style={{ textAlign: 'center' }}>Optional. Doesn't affect your streak.</Small> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

/** Sign out, delete account, join the beta, keep data on this phone only. Same rules as DialogView. */
function Dialog({ kind }) {
  const app = useApp(), c = useColors(), ui = app.ui, P = app.presenters.profile, st = app.services.storage.status();
  const me = app.ctx && app.ctx.me;
  const [user, setUser] = useState(me ? me.account.username : '');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  useEffect(() => { setPw(''); setPw2(''); }, [kind]);
  const busy = !!ui.dialogBusy, err = ui.dialogErr, deviceOnly = st.kind === 'device';
  const pending = st.kind === 'cloud' && !st.online ? st.pending : 0;
  const pwBox = (label) => <><Small style={{ fontWeight: '700' }}>{label}</Small><Field value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" textContentType="password" accessibilityLabel={label} /></>;

  let title, text, extra = null, okTitle, onOk;
  if (kind === 'export') {
    const plain = !!ui.dialogPlain;
    title = 'Save a copy of your data';
    text = 'Everything about you in one file: your answers, check-ins, habits, pain log and settings. Use it to set up the app on a new phone ("Set up from a saved copy" on the start screen).\n\nThe file is locked with a passphrase you choose, so only someone who knows it can read it. Keep it somewhere safe: if you forget it, the file can\'t be opened, not even by us.';
    extra = (
      <>
        {plain ? null : <><Small style={{ fontWeight: '700' }}>Passphrase (at least 10 characters)</Small><Field value={pw} onChangeText={setPw} secureTextEntry autoComplete="off" accessibilityLabel="Passphrase" />
          <Small style={{ fontWeight: '700' }}>Type it again</Small><Field value={pw2} onChangeText={setPw2} secureTextEntry autoComplete="off" accessibilityLabel="Type the passphrase again" /></>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Switch value={plain} onValueChange={(v) => { ui.dialogPlain = v; app.redraw(); }} trackColor={{ true: c.pri }} accessibilityLabel="Save without a passphrase" />
          <Small style={{ flex: 1 }}>Save it without a passphrase instead. Anyone who gets the file can read it.</Small>
        </View>
      </>
    );
    okTitle = plain ? 'Save plain file' : 'Save protected copy';
    onOk = () => app.run(() => P.submitExport(pw, pw2, plain));
  } else if (kind === 'delete') {
    title = 'Delete your account?';
    text = 'This permanently deletes your account and everything in it: your answers, check-ins' + (deviceOnly ? ' and habits' : ', habits and connections. People you\'re connected to lose access right away') + '. It can\'t be undone, so save a copy of your data first if you want one.';
    extra = pwBox('Enter your password to confirm'); okTitle = 'Delete everything';
    onOk = () => app.run(() => P.submitDelete(pw));
  } else if (kind === 'join') {
    title = 'Join the beta?';
    text = 'Help us refine predictions in this beta app. Everything you\'ve logged moves to our server, with a copy kept on this phone so the app still works offline. After that you can connect with close relationships, they can ask to connect with you, and you can sign in on other devices.\n\nYou can move back to this phone only at any time from Profile, which deletes your data from our server.';
    extra = <><Small style={{ fontWeight: '700' }}>Username in the beta</Small><Field value={user} onChangeText={setUser} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Username in the beta" />{pwBox('Your password')}</>;
    okTitle = 'Join the beta'; onOk = () => app.run(() => P.submitJoin(user, pw));
  } else if (kind === 'leave') {
    title = 'Keep your data on this phone only?';
    text = 'Everything is copied to this phone, then your account and all of its data are deleted from our server. Your close relationships are disconnected, and you\'ll only be able to sign in on this phone. Nothing will be sent to us after that.\n\nIf the app is deleted or the phone is lost, your data is gone too, so save a copy now and then from Profile.';
    extra = pwBox('Enter your password to confirm'); okTitle = 'Move to this phone';
    onOk = () => app.run(() => P.submitLeave(pw));
  } else {
    title = 'Sign out?';
    text = pending ? 'You\'re offline, and ' + pending + ' change' + (pending === 1 ? '' : 's') + ' you made haven\'t reached the server yet. Signing out now removes them from this phone, so they\'ll be lost. To keep them, stay signed in until you\'re back online.'
      : deviceOnly ? 'Your data stays on this phone. You can sign back in from the start screen with your username and password.'
      : 'Your data stays saved, and the copy kept on this phone for offline use is removed. You can sign back in from the start screen with your username and password.';
    okTitle = pending ? 'Sign out anyway' : 'Sign out'; onOk = () => app.act('dlgOk');
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1, backgroundColor: c.scrim, justifyContent: 'center', padding: 20 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <View accessibilityViewIsModal style={{ backgroundColor: c.card, borderRadius: 20, padding: 22, gap: 12 }}>
            <H2 style={{ fontSize: 20 }}>{title}</H2>
            <Sub>{text}</Sub>
            {extra}
            <Err>{err}</Err>
            <ServerHint err={err} />
            {busy ? <Small muted>Working on it. Keep the app open...</Small> : null}
            <View style={{ flexDirection: 'row', gap: 10, paddingTop: 6 }}>
              <Btn kind="ghost" title="Cancel" style={{ flex: 1 }} disabled={busy} onPress={() => app.act('dlgCancel')} />
              <Btn title={okTitle} style={{ flex: 1 }} busy={busy} onPress={onOk} />
            </View>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

function Toast({ text }) {
  const c = useColors(), insets = useSafeAreaInsets();
  if (!text) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, bottom: insets.bottom + 80, alignItems: 'center' }}>
      <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={{ backgroundColor: c.strong, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12 }}>
        <Text style={{ color: c.onStrong, fontWeight: '600', fontSize: 14, textAlign: 'center' }}>{text}</Text>
      </View>
    </View>
  );
}

/** A strip at the top while a beta account is offline (AppPresenter.syncBar on the website). */
export function SyncBar() {
  const app = useApp(), c = useColors(), insets = useSafeAreaInsets(), s = app.services.storage.status();
  if (s.kind !== 'cloud' || s.online) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ paddingTop: insets.top + 6, paddingBottom: 8, paddingHorizontal: 16, backgroundColor: c.soft, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <Text style={{ color: c.plum, fontWeight: '600', fontSize: 13, textAlign: 'center' }}>Offline. Changes are saved on this phone{s.pending ? ' (' + s.pending + ' waiting)' : ''} and sent when you're back online.</Text>
    </View>
  );
}
