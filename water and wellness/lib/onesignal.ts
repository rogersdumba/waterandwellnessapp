import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';

// Dynamically import react-onesignal only on web to avoid native build errors
let OneSignal: any = null;

const getOneSignal = async () => {
  if (Platform.OS !== 'web') return null;
  if (!OneSignal) {
    const mod = await import('react-onesignal');
    OneSignal = mod.default;
  }
  return OneSignal;
};

const APP_ID = process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID || '';
const REST_API_KEY = process.env.EXPO_PUBLIC_ONESIGNAL_REST_API_KEY || '';

/**
 * Initialize OneSignal and prompt for push permission.
 * Call this once when the app loads (in _layout.tsx).
 */
export const initOneSignal = async () => {
  if (Platform.OS !== 'web' || !APP_ID || APP_ID === 'PASTE_YOUR_ONESIGNAL_APP_ID_HERE') return;

  try {
    const os = await getOneSignal();
    if (!os) return;

    await os.init({
      appId: APP_ID,
      allowLocalhostAsSecureOrigin: true,
      serviceWorkerPath: '/OneSignalSDKWorker.js',
    });

    // Gently ask for permission after a short delay
    setTimeout(() => {
      os.Slidedown.promptPush();
    }, 3000);
  } catch (err) {
    console.error('[OneSignal] Init error:', err);
  }
};

/**
 * Get this browser's OneSignal Player ID and save it to the user's profile.
 */
export const saveOneSignalPlayerId = async (userId: string) => {
  if (Platform.OS !== 'web') return;

  try {
    const os = await getOneSignal();
    if (!os) return;

    // Get the external user id / player id
    const playerId: string | null = await new Promise((resolve) => {
      os.getUserId((id: string | null) => resolve(id));
    });

    if (!playerId) return;

    await supabase
      .from('user_profiles')
      .update({ onesignal_player_id: playerId })
      .eq('id', userId);

    return playerId;
  } catch (err) {
    console.error('[OneSignal] Save player ID error:', err);
  }
};

/**
 * Schedule all daily reminders for a user via the OneSignal REST API.
 */
export const scheduleOneSignalReminders = async ({
  playerId,
  firstName,
  wakeHour,
  wakeMinute,
  sleepHour,
  sleepMinute,
  frequencyHours,
}: {
  playerId: string;
  firstName: string;
  wakeHour: number;
  wakeMinute: number;
  sleepHour: number;
  sleepMinute: number;
  frequencyHours: number;
}) => {
  if (!REST_API_KEY || REST_API_KEY === 'PASTE_YOUR_ONESIGNAL_REST_API_KEY_HERE') {
    console.warn('[OneSignal] REST API Key not configured.');
    return;
  }

  type Reminder = { hour: number; minute: number; message: string };
  const reminders: Reminder[] = [];

  // Wake-up reminder
  reminders.push({
    hour: wakeHour,
    minute: wakeMinute,
    message: `${firstName}, good morning! 🌅 Time to start your day with fresh water!`,
  });

  // Interval reminders
  const sleepMins = sleepHour * 60 + sleepMinute;
  let currentMins = wakeHour * 60 + wakeMinute + frequencyHours * 60;
  while (currentMins < sleepMins) {
    const h = Math.floor(currentMins / 60);
    const m = currentMins % 60;
    reminders.push({
      hour: h,
      minute: m,
      message: `${firstName}, time to drink some water and stay hydrated! 💧`,
    });
    currentMins += frequencyHours * 60;
  }

  // Sleep reminder
  reminders.push({
    hour: sleepHour,
    minute: sleepMinute,
    message: `${firstName}, last glass of water before bed! 🌙 Sleep well!`,
  });

  // Schedule each reminder via the OneSignal REST API
  for (const reminder of reminders) {
    const scheduledTime = new Date();
    scheduledTime.setHours(reminder.hour, reminder.minute, 0, 0);
    // If time has already passed for today, schedule for tomorrow
    if (scheduledTime <= new Date()) {
      scheduledTime.setDate(scheduledTime.getDate() + 1);
    }

    try {
      await fetch('https://onesignal.com/api/v1/notifications', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${REST_API_KEY}`,
        },
        body: JSON.stringify({
          app_id: APP_ID,
          include_player_ids: [playerId],
          contents: { en: reminder.message },
          headings: { en: 'Water & Wellness Reminder 💧' },
          send_after: scheduledTime.toISOString(),
          delayed_option: 'timezone',
        }),
      });
    } catch (err) {
      console.error('[OneSignal] Schedule error:', err);
    }
  }

  console.log(`[OneSignal] ${reminders.length} reminders scheduled for ${firstName}`);
};
