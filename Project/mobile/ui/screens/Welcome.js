/* Start screen: sign in, or create an account. Signing in goes through WelcomePresenter, so it
   follows the same rules as the website (device-only accounts are checked on the phone only). */
import { useState } from 'react';
import { View, KeyboardAvoidingView, Platform } from 'react-native';
import { useApp, useColors } from '../core/AppContext';
import { Screen, H1, Sub, Eyebrow, Field, Btn, Err, Note, Small } from '../components';

export function WelcomeScreen() {
  const app = useApp(), c = useColors(), ui = app.ui, P = app.presenters.welcome;
  const [user, setUser] = useState(ui.signinUser || '');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);

  const signIn = async (where) => {
    setBusy(true);
    try { await app.run(() => P.submitSignin(where, user, pw)); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen contentStyle={{ paddingTop: 72, paddingHorizontal: 22, gap: 16 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.pri }} />
        <H1 style={{ fontSize: 32, lineHeight: 38 }}>Menstrual Manager</H1>
        <Sub>Understand your cycle, plan around it, and let the people close to you know how to help.</Sub>
        <View style={{ gap: 8 }}>
          <Eyebrow>SIGN IN</Eyebrow>
          <Field accessibilityLabel="Username" placeholder="Username" value={user} onChangeText={setUser} autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username" />
          <Field accessibilityLabel="Password" placeholder="Password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={() => signIn()} />
          <Err>{ui.err}</Err>
          {ui.signinOffer ? <Btn kind="text" small title="Signing in to a beta account? Sign in online" onPress={() => signIn('any')} /> : null}
          <Btn title={busy ? 'Checking your password...' : 'Sign in'} busy={busy} onPress={() => signIn()} />
          {busy ? <Small muted>This can take a few seconds. Passwords are checked slowly on purpose, which makes them much harder to guess.</Small> : null}
        </View>
        <Eyebrow>NEW HERE?</Eyebrow>
        <Btn kind="outline" title="Create an account" onPress={() => app.act('obStart')} />
        <Btn kind="ghost" title="Set up from a saved copy" onPress={() => app.act('restoreStart')} />
        <Note icon="lock">Your logs are private. When you sign up, you choose whether they stay on this phone only or join our beta. People close to you only see an estimate of your cycle, and only if you approve them.</Note>
      </Screen>
    </KeyboardAvoidingView>
  );
}
