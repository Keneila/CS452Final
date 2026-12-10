import { Redirect } from 'expo-router';
import { useApp } from '../ui/core/AppContext';

export default function Index() {
  const app = useApp();
  return <Redirect href={app.ctx && app.ctx.me ? '/today' : '/welcome'} />;
}
