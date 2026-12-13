import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

const ANDROID_CHANNEL_ID = 'argonfit-wellness';

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Ignorar si el entorno actual no soporta handler nativo
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
        name: 'Recordatorios ArgonFit',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 100, 200],
        sound: 'default',
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;

    const requested = await Notifications.requestPermissionsAsync();
    return requested.status === 'granted';
  } catch {
    return false;
  }
}

export async function cancelScheduledNotification(
  id: string | null | undefined
): Promise<void> {
  if (!id || Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Ignorar si la notificación ya expiró o fue cancelada
  }
}

export async function scheduleRestCompleteNotification(
  seconds: number,
  exerciseName: string
): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  const safeSeconds = Math.max(1, Math.round(seconds));
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return null;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Descanso completado',
        body: `Listo para la siguiente serie de ${exerciseName}.`,
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: safeSeconds,
        channelId: Platform.OS === 'android' ? ANDROID_CHANNEL_ID : undefined,
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function scheduleFastingGoalNotification(
  targetHours: number,
  startedAtIso: string
): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    const endMs = new Date(startedAtIso).getTime() + targetHours * 3600 * 1000;
    const remainingSec = Math.floor((endMs - Date.now()) / 1000);
    if (remainingSec <= 5) return null;

    const granted = await requestNotificationPermissions();
    if (!granted) return null;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: `Meta de ayuno ${targetHours}h completada`,
        body: 'Tu ventana de alimentación ya está abierta. Recuerda hidratarte y comer con calma.',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: remainingSec,
        channelId: Platform.OS === 'android' ? ANDROID_CHANNEL_ID : undefined,
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function scheduleFastingCravingWindowNotification(
  targetHours: number,
  startedAtIso: string
): Promise<string | null> {
  if (Platform.OS === 'web' || targetHours < 14) return null;
  try {
    const cravingTriggerMs = new Date(startedAtIso).getTime() + 12 * 3600 * 1000;
    const remainingSec = Math.floor((cravingTriggerMs - Date.now()) / 1000);
    if (remainingSec <= 60) return null;

    const granted = await requestNotificationPermissions();
    if (!granted) return null;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Franja crítica de ayuno (12h)',
        body: 'Es normal sentir un pico de hambre ahora. Prueba 2 min de respiración 4-4-4-4 antes de romper tu ventana.',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: remainingSec,
        channelId: Platform.OS === 'android' ? ANDROID_CHANNEL_ID : undefined,
      },
    });
    return id;
  } catch {
    return null;
  }
}

export async function scheduleDailyPreSleepReminder(
  hour: number,
  minute: number
): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return null;

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Momento de desconexión 4-7-8',
        body: 'Toma 3 minutos de respiración guiada antes de dormir para mejorar tu recuperación.',
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: Math.min(23, Math.max(0, Math.round(hour))),
        minute: Math.min(59, Math.max(0, Math.round(minute))),
        channelId: Platform.OS === 'android' ? ANDROID_CHANNEL_ID : undefined,
      },
    });
    return id;
  } catch {
    return null;
  }
}
