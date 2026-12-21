import { BricolageGrotesque_400Regular, BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque';
import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Colors, Dark } from '@/constants/theme';
import { ThemeContext } from '@/hooks/use-theme';
import { StoreProvider, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    BricolageGrotesque_400Regular,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <StoreProvider>
      <Themed />
    </StoreProvider>
  );
}

/** Applies the light or night palette chosen in Configurações to every screen. */
function Themed() {
  const dark = useStore().data.settings.dark;
  const c = dark ? Dark : Colors;
  const nav = dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeContext.Provider value={c}>
      <ThemeProvider value={{ ...nav, colors: { ...nav.colors, background: c.sky, card: c.paper, primary: c.navy, text: c.navy, border: c.navy } }}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.sky } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="treino" options={{ presentation: 'modal' }} />
          <Stack.Screen name="sessao" options={{ gestureEnabled: false }} />
          <Stack.Screen name="resumo" options={{ gestureEnabled: false }} />
          <Stack.Screen name="iniciar" options={{ animation: 'none' }} />
          <Stack.Screen name="historico/[id]" />
        </Stack>
      </ThemeProvider>
    </ThemeContext.Provider>
  );
}
