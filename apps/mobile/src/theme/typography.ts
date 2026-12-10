import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { Geist_700Bold } from '@expo-google-fonts/geist/700Bold';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono/400Regular';
import { GeistMono_600SemiBold } from '@expo-google-fonts/geist-mono/600SemiBold';

// Só os pesos usados, importados um a um para não embutir a família inteira.
export const fontAssets = {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_800ExtraBold,
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  GeistMono_400Regular,
  GeistMono_600SemiBold,
};

export const fonts = {
  display: 'BricolageGrotesque_800ExtraBold',
  displaySemiBold: 'BricolageGrotesque_600SemiBold',
  text: 'Geist_400Regular',
  textMedium: 'Geist_500Medium',
  textSemiBold: 'Geist_600SemiBold',
  textBold: 'Geist_700Bold',
  mono: 'GeistMono_400Regular',
  monoSemiBold: 'GeistMono_600SemiBold',
} as const;
