/* Sign-up survey (and editing answers later from Profile): the phone version of OnboardingView.
   State lives in app.ui.ob and every rule (validation, where data is kept, creating the account)
   is OnboardingPresenter's, shared with the website. */
import { useEffect, useState } from 'react';
import { View, Pressable, Platform, Switch, KeyboardAvoidingView } from 'react-native';
import { Text } from '../Text';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useColors } from '../core/AppContext';
import { Screen, T, H1, H2, Sub, Small, Label, Field, Btn, Chip, Chips, Err, ServerHint, Card, Steps, Tag, Icon, CONNECT_STEPS } from '../components';
import { SYMPTOM_OPTS, DIAG_OPTS, WHY_OPTS, STAGE_OPTS } from '../../../src/model/surveyOptions.js';
import { REL_OPTS } from '../../../src/model/relationships.js';
import { USERNAME_RULE } from '../../../src/util/usernames.js';
import { MIN_PASSWORD } from '../../../src/util/passwords.js';
import { today, keyOf, parse, fmt } from '../../../src/util/dates.js';

const TITLES = { role: 'Create an account', storage: 'Where your data is kept', basics: 'About you', cycle: 'Your cycle', periods: 'Your periods', health: 'Your health', goals: 'Your goals', supportBasics: 'About you', supportCode: 'Connect to someone' };

export function OnboardingScreen() {
  const app = useApp(), c = useColors(), insets = useSafeAreaInsets(), P = app.presenters.onboarding;
  const o = app.ui.ob, a = o.a, steps = P.steps(), st = steps[o.step], last = o.step === steps.length - 1;
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState({}); // text typed in "Add" boxes, by answer key
  const set = (k, v) => { a[k] = v; app.redraw(); };

  const next = async () => {
    Object.keys(adding).forEach((k) => { if (adding[k].trim()) P.addItems(k, adding[k]); });
    setAdding({});
    setBusy(true);
    try { await app.run(() => P.next()); } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: Math.max(insets.top, 8), paddingHorizontal: 16, gap: 8, backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={o.edit ? 'Cancel editing' : 'Cancel sign-up'} onPress={() => app.act('obCancel')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={20} width={2} /></Pressable>
          <View style={{ flex: 1 }}>
            <H2 style={{ fontSize: 21 }}>{TITLES[st]}</H2>
            {st !== 'role' ? <Small muted>Step {o.edit ? (o.step + 1) + ' of ' + steps.length : o.step + ' of ' + (steps.length - 1)}</Small> : null}
          </View>
        </View>
        <View style={{ height: 4, backgroundColor: c.line, borderRadius: 2, marginBottom: 8 }}><View style={{ height: 4, borderRadius: 2, backgroundColor: c.pri, width: Math.round((o.step + 1) / steps.length * 100) + '%' }} /></View>
      </View>
      <Screen contentStyle={{ paddingTop: 16, gap: 22 }}>
        <Step st={st} o={o} a={a} set={set} adding={adding} setAdding={setAdding} />
        <Err>{o.err}</Err>
        <ServerHint err={o.err} />
      </Screen>
      {busy && last && !o.edit ? <Small muted style={{ textAlign: 'center', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.card }}>Setting up your account. Your password is being secured, which can take a little while on a phone.</Small> : null}
      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 12), backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line }}>
        {o.step > 0 ? <Btn kind="ghost" title="Back" onPress={() => app.act('obBack')} disabled={busy} /> : null}
        <View style={{ flex: 1 }} />
        <Btn title={last ? (o.edit ? 'Save changes' : 'Create account') : 'Next'} busy={busy} onPress={next} />
      </View>
    </KeyboardAvoidingView>
  );
}

function Step({ st, o, a, set, adding, setAdding }) {
  const app = useApp();
  const pick = (k, v) => set(k, a[k] === v ? null : v);
  const toggle = (k, v) => { const l = a[k], i = l.indexOf(v); if (i > -1) l.splice(i, 1); else l.push(v); app.redraw(); };
  const one = (k, opts) => <Chips>{opts.map((x) => <Chip key={x} on={a[k] === x} label={x} onPress={() => pick(k, x)} />)}</Chips>;
  const many = (k, opts) => <Chips>{opts.concat(a[k].filter((x) => opts.indexOf(x) < 0)).map((x) => <Chip key={x} on={a[k].indexOf(x) > -1} label={x} onPress={() => toggle(k, x)} />)}</Chips>;
  const addBox = (k, ph) => (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Field style={{ flex: 1 }} placeholder={ph} accessibilityLabel={ph} value={adding[k] || ''} onChangeText={(v) => setAdding(Object.assign({}, adding, { [k]: v }))}
          onSubmitEditing={() => { app.presenters.onboarding.addItems(k, adding[k] || ''); setAdding(Object.assign({}, adding, { [k]: '' })); }} />
        <Btn kind="outline" small title="Add" onPress={() => { app.presenters.onboarding.addItems(k, adding[k] || ''); setAdding(Object.assign({}, adding, { [k]: '' })); }} />
      </View>
      <Small muted>Separate several with commas.</Small>
    </View>
  );

  if (st === 'role') {
    return (
      <>
        <Sub>Who is this account for?</Sub>
        <Option on={o.role === 'cycle'} onPress={() => app.act('obRole', { 'data-v': 'cycle' })} title="I'm tracking my own cycle" text="Check in daily, get predictions and suggestions, and choose who to share with." />
        <Option on={o.role === 'support'} onPress={() => app.act('obRole', { 'data-v': 'support' })} title="I'm supporting someone" text={'For a partner, spouse, parent, friend, sibling or roommate. See their estimated calendar and tips on how to help. You can\'t see their check-ins.' + (app.services.storage.canChoose() ? ' These accounts are part of our beta, so connecting needs an internet connection.' : '')} />
      </>
    );
  }
  if (st === 'storage') {
    return (
      <>
        <Sub>Your answers and logs are about your health, so you choose where they're kept. You can change this later in Profile.</Sub>
        <StorageChoice on={a.storage} act="obStorage" />
        <Small muted>Either way, your data is never sold, and close relationships only see an estimate you approve, never your check-ins or notes.</Small>
      </>
    );
  }
  if (st === 'basics' || st === 'supportBasics') {
    return (
      <>
        <Q label="Your name"><Field value={a.name} onChangeText={(v) => set('name', v)} autoComplete="name" textContentType="name" accessibilityLabel="Your name" /></Q>
        {o.edit ? null : (
          <>
            <Q label="Choose a username" hint={'You\'ll sign in with this. Use ' + USERNAME_RULE + '.'}><Field value={a.username} onChangeText={(v) => set('username', v)} autoCapitalize="none" autoCorrect={false} autoComplete="username-new" textContentType="username" accessibilityLabel="Choose a username" /></Q>
            <Q label="Create a password" hint={'At least ' + MIN_PASSWORD + ' characters, not your username or a common password. A short phrase is easy to remember.'}><Field value={a.pw} onChangeText={(v) => set('pw', v)} secureTextEntry autoComplete="password-new" textContentType="newPassword" accessibilityLabel="Create a password" /></Q>
          </>
        )}
        {st === 'basics' ? <Q label="How old are you?" hint="Cycles are often less regular in the first few years and again in your 40s, so this helps set expectations.">{one('age', ['Under 20', '20 to 29', '30 to 39', '40 or older', 'Prefer not to say'])}</Q>
          : <Card><H2>What a close relationship account does</H2><Small muted>You'll see an estimate of someone's cycle, picked for how you know them, so you know when to offer help. You won't see their check-ins, symptoms, habits or calendar.</Small><Steps list={['Set up your name and password.', 'Enter the invite code from the person you\'re supporting.', 'Wait for them to approve. We\'ll show you where your request stands.']} /></Card>}
      </>
    );
  }
  if (st === 'cycle') {
    return (
      <>
        <Q label="How long is your average cycle?" hint="From the first day of one period to the first day of the next. Most are 21 to 35 days.">
          <Days value={a.cycleLen} disabled={a.unsure} onChange={(v) => set('cycleLen', v)} label="Cycle length in days" />
          <Toggle on={a.unsure} label="Unpredictable or not sure" onChange={(v) => { a.unsure = v; if (v) a.cycleLen = ''; app.redraw(); }} />
        </Q>
        <Q label="How many days do your periods usually last?">
          <Days value={a.periodLen} disabled={a.periodUnsure} onChange={(v) => set('periodLen', v)} label="Period length in days" />
          <Toggle on={a.periodUnsure} label="Unpredictable or not sure" onChange={(v) => { a.periodUnsure = v; if (v) a.periodLen = ''; app.redraw(); }} />
          {a.periodUnsure ? <Small muted>We'll start with a typical 5-day estimate and learn your real length as you log your period.</Small> : null}
        </Q>
        <Q label="When did your last period start?"><DateField value={a.lastPeriod} onChange={(v) => set('lastPeriod', v)} /></Q>
      </>
    );
  }
  if (st === 'periods') {
    return (
      <>
        <Q label="How heavy are your periods usually?">{one('flow', ['Light', 'Medium', 'Heavy', 'It varies'])}</Q>
        <Q label="How painful are your periods usually?">{one('pain', ['None', 'Mild', 'Moderate', 'Severe'])}
          {a.pain === 'Severe' ? <Warn>Period pain that keeps you from normal activities isn't something you just have to live with. It's worth talking to a doctor.</Warn> : null}</Q>
        <Q label="What are your most common cycle symptoms?" hint="Choose any, or add your own.">{many('symptoms', SYMPTOM_OPTS)}{addBox('symptoms', 'e.g. dizziness, joint pain')}</Q>
      </>
    );
  }
  if (st === 'health') {
    const stage = a.pregnancy;
    return (
      <>
        <Q label="Are you on birth control?">{one('bc', ['Yes', 'No'])}{a.bc === 'Yes' ? <Small muted>Hormonal birth control changes your cycle, so predictions will show expected bleeding days rather than ovulation.</Small> : null}</Q>
        <Q label="Is your body going through any of these life stages right now?" hint="Choose the one that fits best. These can change your cycle a lot, so they change how predictions work.">{one('pregnancy', STAGE_OPTS)}
          {stage === 'Pregnant' ? <Warn>Period predictions will be paused. You can still use the Library, and your doctor or midwife is the best guide right now.</Warn>
            : stage === 'Menopause' ? <Warn>Menopause means 12 months in a row without a period, so period predictions will be paused. You can still check in. Any bleeding after menopause should be checked by a doctor.</Warn>
            : stage === 'Perimenopause' ? <Small muted>Periods often become irregular in the years before menopause, so predictions will be marked as less certain.</Small>
            : stage === 'Postpartum' || stage === 'Breastfeeding' ? <Small muted>Cycles often take a while to settle after pregnancy, so predictions will be marked as less certain.</Small> : null}</Q>
        <Q label="What medications do you typically take?" hint="Include supplements. Your daily habits survey will list these.">
          {a.meds.length ? <Chips>{a.meds.map((m, i) => <Chip key={m} on label={m + '  ×'} onPress={() => { a.meds.splice(i, 1); app.redraw(); }} />)}</Chips> : null}
          {addBox('meds', 'e.g. ibuprofen, iron supplement')}
        </Q>
        <Q label="Any relevant diagnoses?" hint="Only ones a doctor has diagnosed.">{many('diagnoses', DIAG_OPTS)}{addBox('diagnoses', 'Other, e.g. migraine, IBS')}</Q>
      </>
    );
  }
  if (st === 'goals') {
    return (
      <Q label="Why are you interested in tracking your cycle?" hint="Choose any. This shapes which tips you see.">
        {many('why', WHY_OPTS)}
        <Small muted>Anything else?</Small>
        <Field value={a.whyOther} onChangeText={(v) => set('whyOther', v)} placeholder="Optional" accessibilityLabel="Anything else" />
      </Q>
    );
  }
  if (st === 'supportCode') return <SupportCode a={a} set={set} one={one} />;
  return null;
}

function SupportCode({ a, set, one }) {
  const app = useApp(), c = useColors();
  const [status, setStatus] = useState(null);
  useEffect(() => { let live = true; app.presenters.onboarding.codeStatus(a.code).then((s) => { if (live) setStatus(s); }, () => {}); return () => { live = false; }; }, [a.code]);
  return (
    <>
      <Card><H2>How connecting works</H2><Steps list={CONNECT_STEPS} /></Card>
      <Q label="Enter their invite code" hint="6 letters and numbers, like K7M2QP.">
        <Field value={a.code} onChangeText={(v) => set('code', v.toUpperCase())} autoCapitalize="characters" maxLength={6} placeholder="e.g. K7M2QP" style={{ letterSpacing: 2 }} accessibilityLabel="Invite code" />
        {status === null ? null : status ? <Text style={{ color: c.ok, fontWeight: '600' }}>✓ This code belongs to {status.name}</Text> : <Err>No one has that code yet.</Err>}
      </Q>
      <Q label="How do you know this person?" hint="This decides which tips you see first. You can connect with other people later and choose a different relationship for each.">{one('relationship', REL_OPTS)}</Q>
      <Small muted>No code yet? You can skip this and add one later in Profile.</Small>
    </>
  );
}

/** The two places data can be kept (sign-up, and setting up from a saved copy). act: the action a tap runs. */
export function StorageChoice({ on, act }) {
  const app = useApp();
  return (
    <>
      <Option on={on === 'device'} onPress={() => app.act(act, { 'data-v': 'device' })} title="On this phone only"
        text={'Nothing you enter leaves this phone, and the app works fully offline. Your data is encrypted, and the key never leaves this phone. You won\'t be able to connect with close relationships.\n\nIf the app is deleted or the phone is lost, your data is gone too, so save a copy now and then from Profile.'} />
      <Option on={on === 'cloud'} onPress={() => app.act(act, { 'data-v': 'cloud' })} tag="BETA" title="Join the beta"
        text={'Help us refine predictions in this beta app. Your answers and logs are kept on our server, so you can connect to a close relationship\'s account, and they can ask to connect to yours. You can sign in on other devices too.\n\nThe app still works offline when you need it. Changes made offline are sent once you\'re back online.'} />
    </>
  );
}

// ---------- Small pieces ----------
function Q({ label, hint, children }) { return <View style={{ gap: 10 }}><Label>{label}</Label>{hint ? <Small muted>{hint}</Small> : null}{children}</View>; }

function Option({ on, onPress, title, text, tag }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ borderRadius: 18, borderWidth: on ? 2 : 1.5, borderColor: on ? c.pri : c.chipline, backgroundColor: on ? c.soft : c.card, padding: 16, gap: 6 }}>
      {tag ? <Tag>{tag}</Tag> : null}
      <T style={{ fontSize: 17, fontWeight: '700' }}>{title}</T>
      <Small muted>{text}</Small>
    </Pressable>
  );
}

function Warn({ children }) { const c = useColors(); return <View style={{ backgroundColor: c.rose, borderRadius: 10, padding: 12 }}><Small style={{ color: c.plum }}>{children}</Small></View>; }

function Days({ value, disabled, onChange, label }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Field style={{ width: 110, opacity: disabled ? 0.5 : 1 }} editable={!disabled} keyboardType="number-pad" value={String(value || '')} onChangeText={onChange} accessibilityLabel={label} /><Sub>days</Sub></View>;
}

function Toggle({ on, label, onChange }) {
  const c = useColors();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}><Switch value={!!on} onValueChange={onChange} trackColor={{ true: c.pri }} accessibilityLabel={label} /><T style={{ flex: 1 }}>{label}</T></View>;
}

/** A date no later than today, as 'YYYY-MM-DD'. Android opens the system dialog; iOS shows a compact picker. */
export function DateField({ value, onChange }) {
  const max = parse(today()), date = value ? parse(value) : max;
  const changed = (e, d) => { if (e.type === 'set' && d) onChange(keyOf(d)); };
  if (Platform.OS === 'android') {
    return <Btn kind="outline" title={value ? fmt(value, true) : 'Choose a date'} onPress={() => DateTimePickerAndroid.open({ value: date, mode: 'date', maximumDate: max, onChange: changed })} />;
  }
  if (!value) return <Btn kind="outline" title="Choose a date" onPress={() => onChange(today())} />;
  return <View style={{ alignItems: 'flex-start' }}><DateTimePicker value={date} mode="date" display="compact" maximumDate={max} onChange={(e, d) => d && onChange(keyOf(d))} /></View>;
}
