/* Figtree on the phone, the same font as the website. The font files ship inside the app
   (@expo-google-fonts/figtree), so nothing is downloaded. Android can't make a custom font bold by
   itself, so each weight is its own file: Text picks the file for the style's fontWeight. Use this
   Text instead of React Native's everywhere. */
import { Text as RNText, StyleSheet } from 'react-native';
import { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold } from '@expo-google-fonts/figtree';

/** What the root layout loads (useFonts). */
export const FONTS = { Figtree_400Regular, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Figtree_800ExtraBold };

/** The font file for a weight: '700' -> 'Figtree_700Bold'. */
export function figtree(weight) {
  const w = weight === 'bold' ? 700 : Number(weight) || 400;
  return w >= 800 ? 'Figtree_800ExtraBold' : w >= 700 ? 'Figtree_700Bold' : w >= 600 ? 'Figtree_600SemiBold' : w >= 500 ? 'Figtree_500Medium' : 'Figtree_400Regular';
}

export function Text({ style, ...rest }) {
  const flat = StyleSheet.flatten(style) || {};
  return <RNText {...rest} style={[flat, { fontFamily: flat.fontFamily || figtree(flat.fontWeight), fontWeight: 'normal' }]} />;
}
