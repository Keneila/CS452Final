import { useLocalSearchParams } from 'expo-router';
import { PhaseScreen } from '../../../../ui/screens/Insights';

export default function Phase() {
  const { id } = useLocalSearchParams();
  return <PhaseScreen id={id} />;
}
