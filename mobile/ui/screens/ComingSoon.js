/* Tabs that come in the next update (Library, Insights). */
import { View } from 'react-native';
import { Screen, H1, Sub, Icon, Note, AI_NOTE } from '../components';
import { useColors } from '../core/AppContext';

export function ComingSoon({ title, text }) {
  const c = useColors();
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 40 }}>
        <Icon name="spark" size={44} color={c.pri} width={1.6} />
        <H1 style={{ textAlign: 'center' }}>{title}</H1>
        <Sub style={{ textAlign: 'center' }}>{text}</Sub>
      </View>
      <Note>{AI_NOTE}</Note>
    </Screen>
  );
}
