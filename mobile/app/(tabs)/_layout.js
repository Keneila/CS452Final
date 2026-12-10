/* The five tabs, as on the website. Signed-out people go to the start screen. */
import { View } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useApp, useColors } from '../../ui/core/AppContext';
import { Icon } from '../../ui/components';
import { SyncBar } from '../../ui/screens/Overlays';

const TABS = [['today', 'Today', 'sun'], ['calendar', 'Calendar', 'cal'], ['library', 'Library', 'book'], ['insights', 'Insights', 'spark'], ['profile', 'Profile', 'user']];

export default function TabLayout() {
  const app = useApp(), c = useColors();
  if (!app.ctx || !app.ctx.me) return <Redirect href="/welcome" />;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <SyncBar />
      <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.pri, tabBarInactiveTintColor: c.muted, tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line }, tabBarLabelStyle: { fontFamily: 'Figtree_600SemiBold' }, sceneStyle: { backgroundColor: c.bg } }}>
        {TABS.map(([name, title, icon]) => (
          <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color, focused }) => <Icon name={icon} size={24} color={color} width={focused ? 2 : 1.8} /> }} />
        ))}
      </Tabs>
    </View>
  );
}
