import 'expo-router/entry';
import { Platform } from 'react-native';

// Android home-screen widget runs as a headless task alongside the app
if (Platform.OS === 'android') {
  const { registerWidgetTaskHandler } = require('react-native-android-widget');
  const { widgetTaskHandler } = require('./src/features/widget/widgetTaskHandler');
  registerWidgetTaskHandler(widgetTaskHandler);
}
