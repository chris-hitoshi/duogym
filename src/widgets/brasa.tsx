// Home screen widgets (Android). Each layout function is serialized and runs in an isolated
// runtime: no hooks, no app state, no module-scope values. Colors follow the app's light or night theme;
// Glance has no borders or custom fonts, so the navy outlines and Fredoka are left out.
import { Box, Button, Column, Image, Row, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, paddingAll, size } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';

import type { WidgetProps } from '@/lib/logic';

const EMPTY: WidgetProps = { streak: 0, title: 'Abra o app', sub: 'para carregar seu treino', startable: false, url: 'duogym://', week: [], dark: false };

const Small = (p: WidgetProps) => {
  'widget';
  // Design tokens, light and night; inlined because widget functions can't read module values.
  const k = p.dark
    ? { bg: '#121212', ink: '#F2F2F2', ink2: '#A3A3A3', brand: '#4FD1A5', onBrand: '#000000', soft: '#222222', sky: '#000000' }
    : { bg: '#FFFFFF', ink: '#173A34', ink2: '#4F6B65', brand: '#1F7A5C', onBrand: '#FFFFFF', soft: '#D9EEE5', sky: '#EEF4F1' };
  const open = { $type: 'openURL', url: p.url } as never; // openURL is an expo-widgets modifier with no JS helper
  return (
    <Column verticalArrangement="spaceBetween" modifiers={[fillMaxSize(), background(k.bg), cornerRadius(26), paddingAll(14), open]}>
      <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 8 }}>
        <Image source={{ uri: p.streak > 0 ? 'brasa_happy' : 'brasa_rest' }} contentDescription={null} modifiers={[size(34, 34)]} />
        <Text color={k.ink} style={{ fontSize: 40, fontWeight: '700' }}>
          {String(p.streak)}
        </Text>
      </Row>
      <Column>
        <Text color={k.ink} style={{ fontSize: 14, fontWeight: '600' }} maxLines={1}>
          {p.title}
        </Text>
        <Text color={k.ink2} style={{ fontSize: 12 }} maxLines={1}>
          {p.sub}
        </Text>
      </Column>
      <Button colors={{ containerColor: k.brand, contentColor: k.onBrand }} modifiers={[fillMaxWidth(), height(36), cornerRadius(14), open]}>
        <Text color={k.onBrand} style={{ fontSize: 15, fontWeight: '700' }}>
          {p.startable ? 'Treinar' : 'Ver treinos'}
        </Text>
      </Button>
    </Column>
  );
};

const Wide = (p: WidgetProps) => {
  'widget';
  // Design tokens, light and night; inlined because widget functions can't read module values.
  const k = p.dark
    ? { bg: '#121212', ink: '#F2F2F2', ink2: '#A3A3A3', brand: '#4FD1A5', onBrand: '#000000', soft: '#222222', sky: '#000000' }
    : { bg: '#FFFFFF', ink: '#173A34', ink2: '#4F6B65', brand: '#1F7A5C', onBrand: '#FFFFFF', soft: '#D9EEE5', sky: '#EEF4F1' };
  const open = { $type: 'openURL', url: p.url } as never;
  return (
    <Column verticalArrangement="spaceBetween" modifiers={[fillMaxSize(), background(k.bg), cornerRadius(26), paddingAll(14), open]}>
      <Row horizontalArrangement="spaceBetween" verticalAlignment="center" modifiers={[fillMaxWidth()]}>
        <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 8 }}>
          <Image source={{ uri: p.streak > 0 ? 'brasa_happy' : 'brasa_rest' }} contentDescription={null} modifiers={[size(34, 34)]} />
          <Text color={k.ink} style={{ fontSize: 40, fontWeight: '700' }}>
            {String(p.streak)}
          </Text>
          <Text color={k.ink2} style={{ fontSize: 12 }}>
            {p.streak === 1 ? 'dia seguido' : 'dias seguidos'}
          </Text>
        </Row>
        <Column horizontalAlignment="end">
          <Text color={k.ink} style={{ fontSize: 14, fontWeight: '600' }} maxLines={1}>
            {p.title}
          </Text>
          <Text color={k.ink2} style={{ fontSize: 12 }} maxLines={1}>
            {p.sub}
          </Text>
        </Column>
      </Row>
      <Row horizontalArrangement="spaceBetween" modifiers={[fillMaxWidth()]}>
        {p.week.map((d, i) => (
          <Box
            key={i}
            contentAlignment="center"
            modifiers={[size(24, 24), cornerRadius(12), background(d.state === 'done' ? k.brand : d.state === 'plan' ? k.soft : k.sky)]}>
            <Text color={d.state === 'done' ? k.onBrand : d.state === 'plan' ? k.ink : k.ink2} style={{ fontSize: 11, fontWeight: '700' }}>
              {d.letter}
            </Text>
          </Box>
        ))}
      </Row>
      <Button colors={{ containerColor: k.brand, contentColor: k.onBrand }} modifiers={[fillMaxWidth(), height(36), cornerRadius(14), open]}>
        <Text color={k.onBrand} style={{ fontSize: 15, fontWeight: '700' }}>
          {p.startable ? 'Treinar agora' : 'Ver treinos'}
        </Text>
      </Button>
    </Column>
  );
};

export const BrasaSmall = createWidget('BrasaSmall', Small, EMPTY);
export const BrasaWide = createWidget('BrasaWide', Wide, EMPTY);
