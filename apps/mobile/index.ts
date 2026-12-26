import { registerRootComponent } from 'expo';
import App from './App';

// Sentry crash reporting — activate by:
//   1. eas build (EAS Custom Dev Client) — Sentry requires native module
//   2. npm install --prefix apps/mobile @sentry/react-native
//   3. Set EXPO_PUBLIC_SENTRY_DSN in eas.json env or app.config.ts
const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (sentryDsn) {
  import('@sentry/react-native')
    .then(({ init }) =>
      init({ dsn: sentryDsn, tracesSampleRate: __DEV__ ? 0.0 : 0.05 })
    )
    .catch(() => {
      // @sentry/react-native not installed — no-op in Expo Go
    });
}

registerRootComponent(App);
