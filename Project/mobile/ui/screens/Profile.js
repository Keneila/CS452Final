/* Profile: the phone version of ProfileView, from ProfilePresenter.model(), plus the phone-only
   App lock card. */
import { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Text } from '../Text';
import { useApp, useColors } from '../core/AppContext';
import { Screen, T, H1, H2, Small, Btn, Card, Note, Tag, Icon, Chip, Chips, Field, Err, Details, Steps, ReqTracker, SymptomChooser, CONNECT_STEPS, INVITE_STEPS } from '../components';
import { REL_OPTS } from '../../../src/model/relationships.js';
import { initials } from '../../../src/util/names.js';

export function ProfileScreen() {
  const app = useApp(), c = useColors();
  if (!app.ctx || !app.ctx.me) return null;
  const vm = app.presenters.profile.model(app.ctx);
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.strong, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: c.onStrong, fontWeight: '700', fontSize: 20 }}>{initials(vm.name)}</Text></View>
        <View style={{ flex: 1, gap: 4 }}><H1 style={{ fontSize: 24 }}>{vm.name}</H1><Tag>{vm.cycleAcct ? 'Tracking my cycle' : 'Supporting someone'}</Tag></View>
      </View>
      {vm.viewChooser ? (
        <Card><H2>Whose cycle are you viewing?</H2><Small muted>This changes Today and Calendar.</Small>
          <Chips>{vm.viewChooser.opts.map((o) => <Chip key={o.id} on={vm.viewChooser.cur === o.id} label={o.label} onPress={() => app.act('viewAs', { 'data-id': o.id })} />)}</Chips></Card>
      ) : null}
      {vm.cycleAcct ? <Section title="Your cycle" /> : null}
      {vm.learned ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><H2>What the app has learned</H2><Tag>AI ESTIMATE</Tag></View>
          {vm.learned.rows.map((r) => <View key={r[0]} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8, gap: 2 }}><Small muted>{r[0]}</Small><T style={{ fontWeight: '600' }}>{r[1]}</T><Small muted>{r[2]}</Small></View>)}
          {vm.learned.reasons.length ? <Small muted>{vm.learned.reasons.join(' ')}</Small> : null}
        </Card>
      ) : null}
      {vm.answers ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><H2>Your answers</H2><Btn small kind="outline" icon="pencil" title="Edit" onPress={() => app.act('editAnswers')} /></View>
          {vm.answers.map((r) => <AnswerRow key={r[0]} label={r[0]} value={r[1]} />)}
        </Card>
      ) : null}
      {vm.cycleAcct ? <PainSetting /> : null}
      {vm.cycleAcct ? (
        <Card>
          <H2>Reports</H2>
          <Small muted>A one-page summary for your doctor, and day by day logs of what you ate, your sleep, exercise and medicines next to how you felt, with the patterns found between them. Print them, save them as PDFs or share them.</Small>
          <Btn small title="Report for your doctor" style={{ alignSelf: 'flex-start' }} onPress={() => app.go('#/report')} />
          <Chips><Btn small kind="outline" title="Food and symptom log" onPress={() => app.go('#/report/food')} /><Btn small kind="outline" title="Habit log" onPress={() => app.go('#/report/habits')} /></Chips>
        </Card>
      ) : null}
      <Section title="Close relationships" />
      {vm.noConnections ? (
        <Card><H2>Connecting with people close to you</H2><Small muted>Connecting with a partner, parent or friend needs the beta, because their account has to reach yours through our server. Right now your data is kept on this phone only.</Small><Btn small kind="outline" title="Join the beta" style={{ alignSelf: 'flex-start' }} onPress={() => app.act('askJoin')} /></Card>
      ) : vm.owner ? <Owner vm={vm} /> : null}
      {vm.noConnections ? null : <Supporting vm={vm} />}
      <Section title="Privacy and security" />
      <StorageCard s={vm.storage} />
      <LockCard />
      {vm.deviceOnly ? null : <Card><H2>Signed-in devices</H2><Small muted>Lost a phone, or signed in on a shared computer? Sign out everywhere except here.</Small><Btn small kind="outline" title="Sign out on other devices" style={{ alignSelf: 'flex-start' }} onPress={() => app.act('signOutOthers')} /></Card>}
      <Card><H2>Your data</H2><Small muted>Save a copy of everything about you, protected with a passphrase, to keep or to set up the app on a new phone. Or delete your account and all of it for good.</Small>
        <Chips><Btn small kind="outline" title="Save a copy of my data" onPress={() => app.act('exportData')} /><Btn small kind="ghost" title="Delete my account" onPress={() => app.act('askDelete')} /></Chips></Card>
      <Note icon="lock">{(vm.deviceOnly ? 'Your account and logs are kept on this phone only, encrypted, and are never sent to us.' : 'Your account and logs are saved in this app\'s database and are never sold. Close relationships only get an estimate of your cycle, never your answers, check-ins or notes.') + ' This app does not replace a doctor, so always check with one about your health.'}</Note>
      <Card>
        <H2>Appearance</H2><Small muted>Colors for your account. Close relationships keep their own choice.</Small>
        {vm.themes.map((t) => (
          <Pressable key={t.id} accessibilityRole="button" accessibilityState={{ selected: t.on }} onPress={() => app.act('setTheme', { 'data-v': t.id })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: t.on ? 2 : 1, borderColor: t.on ? c.pri : c.line }}>
            <View style={{ flexDirection: 'row' }}>{t.swatches.map((s, i) => <View key={i} style={{ width: 16, height: 32, backgroundColor: s, borderTopLeftRadius: i === 0 ? 8 : 0, borderBottomLeftRadius: i === 0 ? 8 : 0, borderTopRightRadius: i === 3 ? 8 : 0, borderBottomRightRadius: i === 3 ? 8 : 0 }} />)}</View>
            <View style={{ flex: 1 }}><T style={{ fontWeight: '700' }}>{t.name}</T><Small muted>{t.desc}</Small></View>
            {t.on ? <Icon name="check" size={20} color={c.pri} width={2.4} /> : null}
          </Pressable>
        ))}
      </Card>
      <Btn kind="outline" title="Sign out" onPress={() => app.act('askSignOut')} />
    </Screen>
  );
}

/** A heading above a group of cards. */
function Section({ title }) {
  const c = useColors();
  return <Text accessibilityRole="header" style={{ marginTop: 10, marginBottom: -4, fontSize: 13, fontWeight: '700', letterSpacing: 1, color: c.muted }}>{title.toUpperCase()}</Text>;
}

function AnswerRow({ label, value }) {
  const c = useColors();
  return <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8, gap: 2 }}><Small muted>{label}</Small><T style={{ fontWeight: '600', fontSize: 15 }}>{value}</T></View>;
}

/** Close relationships of someone tracking their cycle: sharing choices, invite code, connections. */
function Owner({ vm }) {
  const app = useApp(), c = useColors(), o = vm.owner;
  return (
    <Card>
      <H2>People who support you</H2>
      <Small muted>People you approve see your estimated calendar, forecast and tips on how to help, organized around how they know you. They never see your answers, check-ins, notes or habits.</Small>
      <Details id="share" title="Symptoms new connections may see coming">
        <Small muted>Partners, spouses, parents and others whose view includes how you might feel get a gentle heads-up, like "may notice cramps", for today and the days ahead. It comes from your usual symptoms and from symptoms you logged around the same cycle day in at least two cycles. These are picked to start with when someone asks to connect; you choose for each person when you approve them.</Small>
        <Chips>{o.share.map((x) => <Chip key={x.name} small on={x.on} label={x.name} onPress={() => app.act('shareSym', { 'data-v': x.name })} />)}</Chips>
      </Details>
      <Details id="invite" title="How to invite someone"><Steps list={INVITE_STEPS} /></Details>
      {o.inviteCode ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Text accessibilityLabel={'Invite code ' + o.inviteCode.split('').join(' ')} style={{ fontSize: 26, fontWeight: '700', letterSpacing: 4, color: c.plum }}>{o.inviteCode}</Text>
            <Btn small kind="outline" title={o.copied ? 'Copied' : 'Copy'} onPress={() => app.act('copyCode')} />
            <Btn small kind="text" title="New code" onPress={() => app.act('newCode')} />
          </View>
          <Small muted>Share this code. You'll still approve each person who uses it.</Small>
        </>
      ) : <Btn small title="Create an invite code" style={{ alignSelf: 'flex-start' }} onPress={() => app.act('newCode')} />}
      {o.links.map((l) => (
        <View key={l.supporter} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10, gap: 8 }}>
          <T style={{ fontWeight: '700' }}>{l.name}</T>
          <Small muted>{(l.rel || 'Close relationship') + ' · ' + (l.pending ? 'Waiting for your approval' : 'Connected')}</Small>
          <Small muted>Sees: {l.focus}</Small>
          <SymptomChooser share={l.share} id={l.supporter} name={l.name} act={l.pending ? 'approveShareSym' : 'linkShareSym'} detailsKey={(l.pending ? 'req-' : 'share-') + l.supporter} intro={l.pending ? 'Choose before approving.' : ''} />
          {l.pending ? <Chips><Btn small title="Approve" onPress={() => app.act('linkApprove', { 'data-id': l.supporter })} /><Btn small kind="ghost" title="Decline" onPress={() => app.act('linkDecline', { 'data-id': l.supporter })} /></Chips>
            : <Btn small kind="ghost" title="Remove" style={{ alignSelf: 'flex-start' }} onPress={() => app.act('linkRemove', { 'data-id': l.supporter })} />}
        </View>
      ))}
    </Card>
  );
}

/** People this account supports, and sending a new request. */
function Supporting({ vm }) {
  const app = useApp(), c = useColors(), P = app.presenters;
  const [code, setCode] = useState('');
  const [match, setMatch] = useState(null);
  useEffect(() => { let live = true; P.onboarding.codeStatus(code).then((s) => { if (live) setMatch(s); }, () => {}); return () => { live = false; }; }, [code]);
  const send = async () => { await app.run(() => P.profile.submitCode(code)); if (!app.ui.err) setCode(''); };
  return (
    <Card>
      <H2>People you support</H2>
      {vm.openRequests.map((l) => <ReqTracker key={l.owner} l={l} />)}
      {vm.settled.length ? vm.settled.map((l) => (
        <View key={l.owner} style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10, gap: 6 }}>
          <T style={{ fontWeight: '700' }}>{l.name}</T>
          <Small muted>You're their {(l.rel || 'close relationship').toLowerCase()} · connected</Small>
          <Small muted>You see: {l.focus}</Small>
          <Chips><Btn small kind="outline" title="View" onPress={() => app.act('reqView', { 'data-id': l.owner })} /><Btn small kind="ghost" title="Leave" onPress={() => app.act('linkLeave', { 'data-id': l.owner })} /></Chips>
        </View>
      )) : vm.openRequests.length ? null : <Small muted>{vm.cycleAcct ? 'You can also support friends or family who track their cycle.' : 'You\'re not connected to anyone yet.'}</Small>}
      <T style={{ fontWeight: '700', marginTop: 6 }}>Connect with someone new</T>
      <Details id="connect" title="How connecting works"><Steps list={CONNECT_STEPS} /></Details>
      <Small style={{ fontWeight: '700' }}>1. How do you know them?</Small>
      <Chips>{REL_OPTS.map((o) => <Chip key={o} small on={vm.connRel === o} label={o} onPress={() => app.act('connRel', { 'data-v': o })} />)}</Chips>
      {vm.connRel ? <Small muted>As their {vm.connRel === 'Other' ? 'close relationship' : vm.connRel.toLowerCase()}, you'll see {vm.connFocus}.</Small> : null}
      <Small style={{ fontWeight: '700' }}>2. Enter their invite code</Small>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Field style={{ flex: 1, letterSpacing: 2 }} value={code} onChangeText={(v) => setCode(v.toUpperCase())} placeholder="e.g. K7M2QP" maxLength={6} autoCapitalize="characters" accessibilityLabel="Their invite code" />
        <Btn small title="Send request" onPress={send} />
      </View>
      {match === null ? null : match ? <Text style={{ color: c.ok, fontWeight: '600' }}>✓ This code belongs to {match.name}</Text> : <Err>No one has that code yet.</Err>}
      <Err>{vm.err}</Err>
    </Card>
  );
}

/** "Where your data is kept": on this phone only, or the beta (with sync status). */
function StorageCard({ s }) {
  const app = useApp();
  if (!s.canChoose) return null;
  if (s.kind === 'device') {
    return (
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><H2>Where your data is kept</H2><Tag>This phone only</Tag></View>
        <Small muted>Nothing you enter leaves this phone, and the app works fully offline. Your data is encrypted with a key that never leaves this phone. If the app is deleted or the phone is lost, your data is gone too, so save a copy now and then.</Small>
        <Small muted>Join the beta to help us refine predictions in this beta app, connect with close relationships, and sign in on other devices. Everything you've logged comes with you.</Small>
        <Btn small title="Join the beta" style={{ alignSelf: 'flex-start' }} onPress={() => app.act('askJoin')} />
      </Card>
    );
  }
  const plural = (n) => n + ' change' + (n === 1 ? '' : 's');
  const state = !s.online ? 'You\'re offline. ' + (s.pending ? plural(s.pending) + ' saved on this phone will be sent when you\'re back online.' : 'Anything you change is saved on this phone and sent when you\'re back online.')
    : s.pending ? 'Sending ' + plural(s.pending) + ' made offline...' : 'Everything is up to date.';
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><H2>Where your data is kept</H2><Tag>Beta</Tag></View>
      <Small muted>Thank you for helping us refine predictions in this beta app. Your answers and logs are kept on our server, so close relationships can connect and you can sign in on other devices. The app still works offline.</Small>
      <Small accessibilityLiveRegion="polite">{state}</Small>
      <Chips>
        {!s.online ? <Btn small kind="outline" title="Try again now" onPress={() => app.act('retrySync')} /> : null}
        {s.canLeave ? <Btn small kind="ghost" title="Keep my data on this phone only" onPress={() => app.act('askLeave')} /> : null}
      </Chips>
      {s.canLeave ? null : <Small muted>Close relationship accounts stay in the beta so they can connect.</Small>}
    </Card>
  );
}

/** The hourly pain tracker: off, period days, or any day (PainPresenter.settingModel). */
function PainSetting() {
  const app = useApp(), when = app.presenters.pain.settingModel(app.ctx).when;
  const opts = [[null, 'Off'], ['period', 'Period days'], ['any', 'Any day']];
  return (
    <Card>
      <H2>Pain tracker</H2>
      <Small muted>Log pain on a 0–10 scale and learn which hours around your period are usually hardest. It stays private: close relationships never see it.</Small>
      <Chips>{opts.map(([v, t]) => <Chip key={t} on={when === v} label={t} onPress={() => app.act('setPainTracker', { 'data-v': v || '' })} />)}</Chips>
      <Small muted>{when === 'period' ? 'A "Log pain" button shows on Today once you log that your period started, through the 2 days after it ends.' : when === 'any' ? 'Around your period, a "Log pain" button on Today lets you log by the hour. On other days, the daily check-in asks for one number: the worst it got.' : 'Turning it off keeps anything you already logged.'}</Small>
      {when ? <Btn kind="text" small title="See your pain pattern in Insights" onPress={() => app.go('#/insights/pain')} /> : null}
    </Card>
  );
}

/** Phone only: Face ID / fingerprint / passcode when the app opens. Off by default. */
function LockCard() {
  const app = useApp(), lock = app.lock;
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const flip = async () => { setBusy(true); setErr(''); try { setErr(await lock.set(!lock.on)); } finally { setBusy(false); } };
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><H2>App lock</H2><Tag>{lock.on ? 'On' : 'Off'}</Tag></View>
      <Small muted>Ask for Face ID, your fingerprint or your phone's passcode each time the app opens, and hide what's on screen in the app switcher. This setting is for this phone.</Small>
      <Btn small kind={lock.on ? 'ghost' : 'primary'} busy={busy} title={lock.on ? 'Turn off app lock' : 'Turn on app lock'} style={{ alignSelf: 'flex-start' }} onPress={flip} />
      <Err>{err === 'Cancelled.' ? '' : err}</Err>
    </Card>
  );
}
