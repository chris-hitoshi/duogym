import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import type { WidgetProps } from '@/lib/logic';

// expo-widgets has no native module in Expo Go, so the widgets only load in a development build.
const widgets: typeof import('@/widgets/brasa') | null =
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded on demand, see above
  Platform.OS === 'android' && requireOptionalNativeModule('ExpoWidgets') ? require('@/widgets/brasa') : null;

export function syncWidgets(props: WidgetProps) {
  widgets?.BrasaSmall.updateSnapshot(props);
  widgets?.BrasaWide.updateSnapshot(props);
}
