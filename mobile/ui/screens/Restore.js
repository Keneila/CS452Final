/* "Set up from a saved copy" on the phone: the phone version of RestoreView, from
   RestorePresenter.model(). The file is picked with the system file picker and read on the phone;
   the temporary copy the picker makes is deleted right after it's read. */
import { useState } from 'react';
import { View, Pressable, Platform, KeyboardAvoidingView } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useColors } from '../core/AppContext';
import { Screen, T, H2, Sub, Small, Btn, Card, Field, Label, Err, Note, Icon, Eyebrow, ServerHint } from '../components';
import { StorageChoice } from './Onboarding';
import { USERNAME_RULE } from '../../../src/util/usernames.js';
import { MIN_PASSWORD } from '../../../src/util/passwords.js';

const TITLES = { file: 'Set up from a saved copy', unlock: 'Enter the passphrase', details: 'Check and finish' };

export function RestoreScreen() {
  const app = useApp(), c = useColors(), insets = useSafeAreaInsets(), R = app.presenters.restore, vm = R.model();
  const [pass, setPass] = useState('');
  const [user, setUser] = useState(vm.username || '');
  const [pw, setPw] = useState('');
  const [picking, setPicking] = useState(false);
  const busy = vm.busy || picking;

  const pick = async () => {
    setPicking(true);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const asset = res.assets[0];
      if (asset.size && asset.size > 20 * 1024 * 1024) { app.ui.restore.err = 'That file is too big to be a saved copy.'; app.redraw(); return; }
      const file = new File(asset.uri);
      const text = await file.text();
      try { file.delete(); } catch (e) { /* the system may clear it itself */ }
      await app.run(() => R.loadFile(asset.name, text));
      setUser(app.presenters.restore.model().username || '');
    } finally { setPicking(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: Math.max(insets.top, 8), paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cancel" disabled={busy} onPress={() => app.act('restoreCancel')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={20} width={2} /></Pressable>
        <H2 style={{ fontSize: 21, flex: 1 }}>{TITLES[vm.step]}</H2>
      </View>
      <Screen contentStyle={{ paddingTop: 16, gap: 18 }}>
        {vm.step === 'file' ? (
          <>
            <Sub>Choose the file you saved from Profile ("Save a copy of my data") on your other phone or on the website. Everything in it comes back here: your answers, check-ins, habits, pain log and settings.</Sub>
            <Btn title={picking ? 'Opening...' : 'Choose your saved copy'} busy={picking} onPress={pick} />
            <Note icon="lock">The file is opened on this phone only. Nothing is sent anywhere until you choose where to keep your data.</Note>
          </>
        ) : vm.step === 'unlock' ? (
          <>
            <Sub><T style={{ fontWeight: '700' }}>{vm.fileName}</T> is protected with a passphrase. Enter the one you chose when you saved it.</Sub>
            <Label>Passphrase</Label>
            <Field value={pass} onChangeText={setPass} secureTextEntry autoComplete="off" editable={!busy} accessibilityLabel="Passphrase" onSubmitEditing={() => app.run(() => R.unlock(pass))} />
            {vm.busy ? <Small muted accessibilityLiveRegion="polite">Opening the file. This takes a few seconds on purpose: it's what makes the passphrase hard to guess.</Small> : null}
            <Small muted>Forgot it? The file can't be opened without it, not even by us.</Small>
          </>
        ) : (
          <>
            <Card>
              <Eyebrow>{vm.encrypted ? 'OPENED WITH YOUR PASSPHRASE' : 'SAVED COPY'}</Eyebrow>
              <H2>{vm.summary.name}</H2>
              {vm.summary.savedOn ? <Small muted>Saved {vm.summary.savedOn}</Small> : null}
              <T style={{ fontSize: 15 }}>{vm.summary.lines.join(' · ')}</T>
              {vm.summary.connections ? <Small muted>Connections with close relationships aren't part of a copy, because they belong to the other person too. Connect again with an invite code.</Small> : null}
            </Card>
            {vm.asksStorage ? <View style={{ gap: 10 }}><Label>Where should your data be kept?</Label><StorageChoice on={vm.storage} act="restoreStorage" /></View> : null}
            <View style={{ gap: 8 }}>
              <Label>Username</Label>
              <Field value={user} onChangeText={setUser} autoCapitalize="none" autoCorrect={false} autoComplete="username" accessibilityLabel="Username" />
              <Small muted>The one from your saved copy, or a new one. Use {USERNAME_RULE}.</Small>
            </View>
            <View style={{ gap: 8 }}>
              <Label>Choose a password</Label>
              <Field value={pw} onChangeText={setPw} secureTextEntry autoComplete="password-new" textContentType="newPassword" accessibilityLabel="Choose a password" />
              <Small muted>Copies don't include your password. At least {MIN_PASSWORD} characters.</Small>
            </View>
            {vm.busy ? <Small muted accessibilityLiveRegion="polite">Setting up your account...</Small> : null}
          </>
        )}
        <Err>{vm.err}</Err>
        <ServerHint err={vm.err} />
      </Screen>
      {vm.step === 'file' ? null : (
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12), backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line }}>
          <Btn kind="ghost" title="Choose another file" disabled={busy} onPress={() => { setPass(''); app.act('restoreBack'); }} />
          <View style={{ flex: 1 }} />
          <Btn title={vm.step === 'unlock' ? 'Open' : 'Set up my account'} busy={vm.busy} onPress={() => app.run(() => (vm.step === 'unlock' ? R.unlock(pass) : R.finish(user, pw)))} />
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
