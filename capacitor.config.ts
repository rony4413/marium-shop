import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.marium.pos',
  appName: 'Marium POS',
  server: {
    url: 'https://marium-shop.vercel.app/dashboard',
    cleartext: false,
  },
};

export default config;