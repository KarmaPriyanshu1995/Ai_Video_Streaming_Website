import { registerRootComponent } from 'expo';
import App from './App';

// Sentry crash reporting. The app can't be built while this import points to a package that
// isn't installed, so it stays commented out until then. To activate:
//   1. npm install --prefix apps/mobile @sentry/react-native (needs an EAS dev client)
//   2. Set EXPO_PUBLIC_SENTRY_DSN in eas.json
//   3. Uncomment:
// import { init } from '@sentry/react-native';
// const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
// if (dsn) init({ dsn, tracesSampleRate: __DEV__ ? 0 : 0.05 });

registerRootComponent(App);
