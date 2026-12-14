import type { CapacitorConfig } from '@capacitor/cli';

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

const config: CapacitorConfig = {
  appId: 'com.linkit.game',
  appName: 'LinkIt',
  webDir: 'out',
  server: serverUrl
    ? {
        url: serverUrl,
        cleartext: false,
        androidScheme: 'https',
      }
    : {
        androidScheme: 'https',
      },
  plugins: {
    StatusBar: {
      // "LIGHT" renders dark icons/text on LinkIt's light #FDF8F5 warm-cream background
      style: 'LIGHT',
      backgroundColor: '#FDF8F5',
      overlaysWebView: false,
    },
  },
};

export default config;

