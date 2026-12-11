import { useLocalSearchParams } from 'expo-router';
import { LibraryScreen } from '../../../../ui/screens/Library';

export default function LibraryCategory() {
  const { cat } = useLocalSearchParams();
  return <LibraryScreen cat={cat} />;
}
