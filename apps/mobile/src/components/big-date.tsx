import { colors, formatDayMonth } from '@meurole/brand';
import { Text, type TextStyle } from 'react-native';
import { fonts } from '@/theme/typography';

// A data grande da credencial: "17/01" com a barra em laranja.
export function BigDate({
  isoDate,
  size = 22,
  color = colors.grafite,
}: {
  isoDate: string | null;
  size?: number;
  color?: string;
}) {
  const [day = '--', month = '--'] = isoDate ? formatDayMonth(isoDate).split('/') : [];
  const style: TextStyle = {
    fontFamily: fonts.display,
    fontSize: size,
    lineHeight: size * 1.05,
    letterSpacing: -size * 0.04,
    color,
  };
  return (
    <Text style={style} accessibilityLabel={isoDate ? `Dia ${day} do ${month}` : 'Data a definir'}>
      {day}
      <Text style={{ color: colors.holofote }}>/</Text>
      {month}
    </Text>
  );
}
