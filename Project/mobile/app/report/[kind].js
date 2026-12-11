/* The doctor report and the two logs, opened over the tabs: /report/doctor, /report/food, /report/habits. */
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../ui/core/AppContext';
import { ReportScreen } from '../../ui/screens/Report';

export default function Report() {
  const app = useApp(), { kind } = useLocalSearchParams();
  if (!app.ctx || !app.ctx.me) return <Redirect href="/welcome" />;
  return <ReportScreen kind={kind === 'food' || kind === 'habits' ? kind : 'doctor'} />;
}
