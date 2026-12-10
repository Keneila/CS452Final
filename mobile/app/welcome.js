import { Redirect } from 'expo-router';
import { useApp } from '../ui/core/AppContext';
import { WelcomeScreen } from '../ui/screens/Welcome';

export default function Welcome() {
  const app = useApp();
  if (app.ctx && app.ctx.me) return <Redirect href="/today" />;
  return <WelcomeScreen />;
}
