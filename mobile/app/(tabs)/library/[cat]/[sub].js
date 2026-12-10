import { useLocalSearchParams } from 'expo-router';
import { LibraryScreen } from '../../../../ui/screens/Library';

export default function LibraryArticle() {
  const { cat, sub } = useLocalSearchParams();
  return <LibraryScreen cat={cat} sub={sub} />;
}
