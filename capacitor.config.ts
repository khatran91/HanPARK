/// <reference types="@capacitor/local-notifications" />
import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'vn.hanpark.app',
  appName: 'HanPark',
  webDir: 'dist/client',
  plugins: {
    LocalNotifications: {
      iconColor: '#173f35',
      presentationOptions: ['badge', 'sound', 'banner', 'list'],
    },
  },
}

export default config
