import type { CapacitorConfig } from '@capacitor/cli';

// App-Store-Hülle (M6b). appId ggf. an deine Bundle-ID im Apple-Konto
// anpassen, bevor das Xcode-Projekt erstmalig signiert wird.
const config: CapacitorConfig = {
  appId: 'de.johannesvollmer.setline',
  appName: 'Setline',
  webDir: 'dist',
  ios: {
    // dunkler App-Hintergrund hinter der WebView (wie --bg im CSS)
    backgroundColor: '#101317',
  },
};

export default config;
