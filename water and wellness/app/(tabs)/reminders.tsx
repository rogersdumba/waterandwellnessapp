import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { MapPin, ArrowLeft, Sun, Footprints, Droplet, Bell, Check } from 'lucide-react-native';
import * as Notifications from 'expo-notifications';
import { LinearGradient } from 'expo-linear-gradient';
import { saveOneSignalPlayerId, scheduleOneSignalReminders } from '@/lib/onesignal';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function RemindersScreen() {
  const { user, profile, refreshProfile } = useAuth();
  const [frequency, setFrequency] = useState(2);
  const [wakeTime, setWakeTime] = useState(new Date());
  const [sleepTime, setSleepTime] = useState(new Date());
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (profile) {
      setFrequency(profile.reminder_frequency || 2); // Default fallback
      setNotificationsEnabled(profile.notifications_enabled);

      if (profile.wake_time) {
        const wake = new Date();
        const parts = profile.wake_time.split(':');
        if (parts.length >= 2) {
          wake.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
          setWakeTime(wake);
        }
      }

      if (profile.sleep_time) {
        const sleep = new Date();
        const parts = profile.sleep_time.split(':');
        if (parts.length >= 2) {
          sleep.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
          setSleepTime(sleep);
        }
      }
    }
  }, [profile]);

  const scheduleNotifications = async () => {
    try {
      if (Platform.OS === 'web') {
        if ('Notification' in window) {
          if (Notification.permission === 'default') {
            await Notification.requestPermission();
          }
          if (Notification.permission === 'granted' && notificationsEnabled) {
            const firstName = profile?.full_name?.split(' ')[0] || 'Friend';
            window.alert(`${firstName}, your reminders for Water and Wellness Reminder App are now active! 🌊🔔`);
          }
        }
        return;
      }

      await Notifications.cancelAllScheduledNotificationsAsync();
      
      if (!notificationsEnabled) return;

      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        const { status: newStatus } = await Notifications.requestPermissionsAsync();
        if (newStatus !== 'granted') return;
      }

      const wakeH = wakeTime.getHours();
      const wakeM = wakeTime.getMinutes();
      const sleepH = sleepTime.getHours();
      const sleepM = sleepTime.getMinutes();
      
      const wakeMinsTotal = wakeH * 60 + wakeM;
      const sleepMinsTotal = sleepH * 60 + sleepM;
      const frequencyMins = frequency * 60;

      const firstName = profile?.full_name?.split(' ')[0] || 'Friend';
      const formatDisplayTime = (h: number, m: number) => {
        const period = h >= 12 ? 'PM' : 'AM';
        const displayH = h % 12 || 12;
        return `${displayH}:${m.toString().padStart(2, '0')}${period}`;
      };

      // 1. Wake up reminder
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Water and Wellness Reminder App',
          body: `${firstName}, it's ${formatDisplayTime(wakeH, wakeM)}, good morning! Time to start your day with fresh water! ☀️`,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
          hour: wakeH,
          minute: wakeM,
          repeats: true,
        },
      });

      // 2. Interval reminders
      let currentMins = wakeMinsTotal + frequencyMins;
      while (currentMins < sleepMinsTotal) {
        const h = Math.floor(currentMins / 60);
        const m = currentMins % 60;
        
        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Water and Wellness Reminder App',
            body: `${firstName}, it's ${formatDisplayTime(h, m)}, time to drink some water and stay hydrated! 💧`,
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
            hour: h,
            minute: m,
            repeats: true,
          },
        });
        currentMins += frequencyMins;
      }

      // 3. Sleep reminder
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Water and Wellness Reminder App',
          body: `${firstName}, it's ${formatDisplayTime(sleepH, sleepM)}, time for your final glass of water before sleep! 🌙`,
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
          hour: sleepH,
          minute: sleepM,
          repeats: true,
        },
      });

      console.log('Notifications scheduled successfully');
    } catch (error) {
      console.error('Error scheduling notifications:', error);
    }
  };

  const cycleFrequency = async () => {
    const newFreq = frequency === 1 ? 2 : frequency === 2 ? 3 : 1;
    setFrequency(newFreq);
    await handleSave(newFreq, wakeTime, sleepTime);
  };

  const handleSave = async (f = frequency, w = wakeTime, s = sleepTime) => {
    if (!user) return;
    setLoading(true);
    try {
      const wakeTimeStr = w ? w.toTimeString().split(' ')[0] : '07:00:00';
      const sleepTimeStr = s ? s.toTimeString().split(' ')[0] : '22:00:00';

      const { error } = await supabase
        .from('user_profiles')
        .update({
          reminder_frequency: f,
          wake_time: wakeTimeStr,
          sleep_time: sleepTimeStr,
        })
        .eq('id', user.id);

      if (error) throw error;

      if (Platform.OS === 'web') {
        // Save player ID and schedule OneSignal web push notifications
        const playerId = await saveOneSignalPlayerId(user.id);
        if (playerId && notificationsEnabled) {
          const firstName = profile?.full_name?.split(' ')[0] || 'Friend';
          await scheduleOneSignalReminders({
            playerId,
            firstName,
            wakeHour: (w || wakeTime).getHours(),
            wakeMinute: (w || wakeTime).getMinutes(),
            sleepHour: (s || sleepTime).getHours(),
            sleepMinute: (s || sleepTime).getMinutes(),
            frequencyHours: f,
          });
          window.alert(`${firstName}, your reminders are now active! 🔔 You'll receive push notifications even when the app is closed.`);
        }
      } else {
        await scheduleNotifications();
      }

      await refreshProfile();
    } catch (error) {
      console.error('Error saving settings:', error);
      if (Platform.OS !== 'web') Alert.alert('Error', 'Failed to save settings.');
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getUpcomingReminders = () => {
    const reminders = [];
    const now = new Date();
    
    // Normalize wake/sleep to today for comparison
    const start = new Date();
    start.setHours(wakeTime.getHours(), wakeTime.getMinutes(), 0, 0);
    
    const end = new Date();
    end.setHours(sleepTime.getHours(), sleepTime.getMinutes(), 0, 0);
    
    // 1. Wake up reminder
    reminders.push({
      time: formatTime(start),
      description: 'Wake Up & Hydrate',
      icon: <Sun size={40} color={start < now ? '#94a3b8' : '#f59e0b'} style={styles.cardIllustration} />,
      colors: start < now ? ['#f1f5f9', '#e2e8f0'] : (['#fef9c3', '#fef08a'] as const),
      isDone: start < now,
    });

    // 2. Interval reminders
    let current = new Date(start);
    const intervalMs = frequency * 60 * 60 * 1000;
    
    while (true) {
      current = new Date(current.getTime() + intervalMs);
      if (current.getTime() >= end.getTime() - (30 * 60 * 1000)) break; // Stop if too close to sleep
      
      const done = current < now;
      reminders.push({
        time: formatTime(current),
        description: 'Time to Drink Water',
        icon: done ? <Check size={32} color="#94a3b8" style={styles.cardIllustration} /> : <Text style={[styles.cardIllustration, {fontSize: 32}]}>💧</Text>,
        colors: done ? ['#f1f5f9', '#e2e8f0'] : (['#e0f2fe', '#bae6fd'] as const),
        isDone: done,
      });
    }

    // 3. Sleep time reminder
    const sleepDone = end < now;
    reminders.push({
      time: formatTime(end),
      description: 'Final Sip & Rest',
      icon: <Footprints size={40} color={sleepDone ? '#94a3b8' : '#0ea5e9'} style={styles.cardIllustration} />,
      colors: sleepDone ? ['#f1f5f9', '#e2e8f0'] : (['#bae6fd', '#7dd3fc'] as const),
      isDone: sleepDone,
    });

    return reminders;
  };

  const upcomingReminders = getUpcomingReminders();

  return (
    <LinearGradient colors={['#7dd3fc', '#0ea5e9', '#0284c7']} style={styles.container}>
      <View style={styles.header}>
        <Droplet size={24} color="#0ea5e9" />
        <Text style={styles.headerTitle}>Reminders</Text>
        <View style={{width: 24}} /> 
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        
        <Text style={[styles.sectionTitle, {color: '#fff'}]}>Upcoming Reminders</Text>

        <View style={styles.reminderCardsContainer}>
          {!notificationsEnabled ? (
            <View style={styles.disabledNotice}>
              <Bell size={24} color="#94a3b8" />
              <Text style={styles.disabledNoticeText}>Notifications are currently disabled</Text>
            </View>
          ) : (
            upcomingReminders.map((reminder, index) => (
              <LinearGradient 
                key={index}
                colors={reminder.colors as any} 
                style={styles.gradientCard} 
                start={{ x: 0, y: 0 }} 
                end={{ x: 1, y: 0 }}
              >
                <View>
                  <Text style={[styles.cardTime, reminder.isDone && styles.doneText]}>{reminder.time}</Text>
                  <Text style={[styles.cardDescription, reminder.isDone && styles.doneText]}>{reminder.description}</Text>
                </View>
                {reminder.icon}
              </LinearGradient>
            ))
          )}
        </View>

        <Text style={[styles.sectionTitle, {marginTop: 20, color: '#fff'}]}>Reminder Settings</Text>
        
        <View style={styles.settingsList}>
          <TouchableOpacity style={styles.settingItem} onPress={cycleFrequency}>
            <Text style={styles.settingLabel}>Frequency</Text>
            <View style={styles.settingValueContainer}>
              <Text style={styles.settingValue}>Every {frequency} Hours</Text>
              <Text style={styles.chevron}>›</Text>
            </View>
          </TouchableOpacity>

          <View style={styles.separator} />

          <View style={styles.settingItem}>
            <Text style={styles.settingLabel}>Start Time</Text>
            <View style={styles.settingValueContainer}>
              {Platform.OS === 'web' ? (
                <input
                  type="time"
                  value={wakeTime.toTimeString().slice(0, 5)}
                  onChange={(e) => {
                    const [hours, minutes] = e.target.value.split(':');
                    const newTime = new Date(wakeTime);
                    newTime.setHours(parseInt(hours, 10), parseInt(minutes, 10));
                    setWakeTime(newTime);
                    handleSave(frequency, newTime, sleepTime);
                  }}
                  style={{
                    border: 'none',
                    backgroundColor: 'transparent',
                    fontSize: 16,
                    color: '#3b82f6',
                    fontWeight: 600,
                    outline: 'none',
                    textAlign: 'right',
                    cursor: 'pointer'
                  }}
                />
              ) : (
                <Text style={styles.settingValue}>{formatTime(wakeTime)}</Text>
              )}
              {Platform.OS !== 'web' && <Text style={styles.chevron}>›</Text>}
            </View>
          </View>

          <View style={styles.separator} />

          <View style={styles.settingItem}>
            <Text style={styles.settingLabel}>End Time</Text>
            <View style={styles.settingValueContainer}>
               {Platform.OS === 'web' ? (
                <input
                  type="time"
                  value={sleepTime.toTimeString().slice(0, 5)}
                  onChange={(e) => {
                    const [hours, minutes] = e.target.value.split(':');
                    const newTime = new Date(sleepTime);
                    newTime.setHours(parseInt(hours, 10), parseInt(minutes, 10));
                    setSleepTime(newTime);
                    handleSave(frequency, wakeTime, newTime);
                  }}
                  style={{
                    border: 'none',
                    backgroundColor: 'transparent',
                    fontSize: 16,
                    color: '#3b82f6',
                    fontWeight: 600,
                    outline: 'none',
                    textAlign: 'right',
                    cursor: 'pointer'
                  }}
                />
              ) : (
                <Text style={styles.settingValue}>{formatTime(sleepTime)}</Text>
              )}
              {Platform.OS !== 'web' && <Text style={styles.chevron}>›</Text>}
            </View>
          </View>
        </View>

      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#fff',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 20,
    padding: 4,
  },
  tabButton: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 16,
  },
  tabButtonActive: {
    backgroundColor: '#0ea5e9',
    shadowColor: '#0ea5e9',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1e293b',
  },
  content: {
    padding: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 16,
  },
  reminderCardsContainer: {
    gap: 16,
  },
  gradientCard: {
    borderRadius: 20,
    padding: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  cardTime: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1e293b',
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 15,
    fontWeight: '500',
    color: '#475569',
  },
  cardIllustration: {
    opacity: 0.9,
  },
  doneText: {
    color: '#94a3b8',
    textDecorationLine: 'line-through',
  },
  settingsList: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#334155',
  },
  settingValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  settingValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0ea5e9',
    marginRight: 6,
  },
  chevron: {
    fontSize: 18,
    fontWeight: '600',
    color: '#0ea5e9',
    marginTop: -2,
  },
  separator: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginLeft: 20,
  },
  disabledNotice: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
  },
  disabledNoticeText: {
    marginTop: 12,
    fontSize: 14,
    color: '#94a3b8',
    fontWeight: '500',
    textAlign: 'center',
  },
});
