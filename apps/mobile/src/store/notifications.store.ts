import { create } from 'zustand';
import { Platform, PermissionsAndroid } from 'react-native';

interface NotificationsState {
  fcmToken: string | null;
  permissionGranted: boolean;
  registerToken: (accessToken: string) => Promise<void>;
  requestPermission: () => Promise<void>;
}

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000/api/v1';

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  fcmToken: null,
  permissionGranted: false,

  requestPermission: async () => {
    try {
      if (Platform.OS === 'ios') {
        // On iOS, @react-native-firebase/messaging handles permissions at native layer
        // Dynamic import to avoid crashing in environments without the native module
        const messaging = (await import('@react-native-firebase/messaging')).default;
        const status = await messaging().requestPermission();
        const granted =
          status === messaging.AuthorizationStatus.AUTHORIZED ||
          status === messaging.AuthorizationStatus.PROVISIONAL;
        set({ permissionGranted: granted });
      } else {
        // Android 13+
        if (Platform.Version >= 33) {
          const result = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          );
          set({ permissionGranted: result === PermissionsAndroid.RESULTS.GRANTED });
        } else {
          set({ permissionGranted: true });
        }
      }
    } catch {
      // Native module unavailable (e.g. simulator without Google Play Services)
    }
  },

  registerToken: async (accessToken: string) => {
    try {
      await get().requestPermission();

      const messaging = (await import('@react-native-firebase/messaging')).default;
      const token = await messaging().getToken();
      if (!token) return;

      const deviceId = `rn-${Platform.OS}-${token.slice(0, 16)}`;

      await fetch(`${API_BASE}/notifications/devices`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          device_id: deviceId,
          token,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
        }),
      });

      set({ fcmToken: token });
    } catch {
      // Non-fatal — app works without push notifications
    }
  },
}));
