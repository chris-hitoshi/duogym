import { createContext, useContext } from 'react';

import { Colors, type Palette } from '@/constants/theme';

/** The active palette, light or night, chosen in Configurações. */
export const ThemeContext = createContext<Palette>(Colors);

export function useTheme() {
  return useContext(ThemeContext);
}
