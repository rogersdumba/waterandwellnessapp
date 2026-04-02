import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
  Image,
  ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/Button';
import { AuthInput } from '@/components/AuthInput';
import { User, LogOut, Camera, Bell, Clock, Moon } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { decode } from 'base64-arraybuffer';
import { LinearGradient } from 'expo-linear-gradient';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile, signOut } = useAuth();
  
  const webInputStyle = {
    border: 'none',
    backgroundColor: 'transparent',
    fontSize: 16,
    color: '#0ea5e9',
    fontWeight: '600',
    outline: 'none',
    textAlign: 'right',
    cursor: 'pointer',
  } as const;
  
  const [fullName, setFullName] = useState('');
  const [dailyGoal, setDailyGoal] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [wakeTime, setWakeTime] = useState(new Date());
  const [sleepTime, setSleepTime] = useState(new Date());
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setDailyGoal(profile.daily_goal?.toString() || '2000');
      
      if (profile.avatar_url) {
        setAvatarUrl(profile.avatar_url);
      }

      if (profile.wake_time) {
        const [h, m] = profile.wake_time.split(':');
        const d = new Date();
        d.setHours(parseInt(h), parseInt(m), 0, 0);
        setWakeTime(d);
      }

      if (profile.sleep_time) {
        const [h, m] = profile.sleep_time.split(':');
        const d = new Date();
        d.setHours(parseInt(h), parseInt(m), 0, 0);
        setSleepTime(d);
      }

      setNotificationsEnabled(profile.notifications_enabled);
    }
  }, [profile]);

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        uploadAvatar(result.assets[0].base64, result.assets[0].mimeType || 'image/jpeg');
      }
    } catch (error) {
      console.error('Error selecting image:', error);
      Alert.alert('Error', 'Failed to select image');
    }
  };

  const uploadAvatar = async (base64File: string, mimeType: string) => {
    if (!user) return;
    try {
      setUploading(true);
      const filePath = `${user.id}/${Date.now()}.${mimeType.split('/')[1]}`;
      const contentType = mimeType;

      const { data, error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, decode(base64File), { 
          contentType, 
          upsert: true 
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      setAvatarUrl(publicUrl);

      // Save to profile
      await handleSave(publicUrl);

    } catch (error) {
      console.error('Error uploading avatar:', error);
      Alert.alert('Upload Failed', 'There was an error uploading your avatar.');
    } finally {
      setUploading(false);
    }
  };



  const scheduleAllNotifications = async (enabled: boolean, showFeedback = false) => {
    if (Platform.OS === 'web') {
      if ('Notification' in window && enabled && showFeedback) {
        const firstName = fullName.split(' ')[0] || 'Friend';
        if (Notification.permission === 'granted') {
          new Notification('Water and Wellness Reminder App', {
            body: `${firstName}, reminders are now active on your browser! 💧`,
          });
          window.alert(`${firstName}, your reminders are now active! 🌊🔔`);
        } else if (Notification.permission !== 'denied') {
          const permission = await Notification.requestPermission();
          if (permission === 'granted') {
            new Notification('Water and Wellness Reminder App', {
              body: `${firstName}, reminders are now active on your browser! 💧`,
            });
          }
        } else {
          window.alert('Notifications are blocked by your browser settings.');
        }
      }
      return;
    }
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
      if (!enabled || !profile) return;

      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        const { status: newStatus } = await Notifications.requestPermissionsAsync();
        if (newStatus !== 'granted') return;
      }

      const firstName = fullName.split(' ')[0] || 'Friend';
      const [wakeH, wakeM] = (profile.wake_time || '07:00:00').split(':').map(Number);
      const [sleepH, sleepM] = (profile.sleep_time || '22:00:00').split(':').map(Number);
      const frequency = profile.reminder_frequency || 2;

      let currentHour = wakeH;
      while (currentHour <= sleepH) {
        const period = currentHour >= 12 ? 'PM' : 'AM';
        const displayHour = currentHour % 12 || 12;
        const formattedTime = `${displayHour}:${wakeM.toString().padStart(2, '0')}${period}`;
        
        let message = 'time to drink some water and stay hydrated! 💧';
        if (currentHour === wakeH) {
          message = 'good morning! Time to start your day with fresh water! ☀️';
        } else if (currentHour === sleepH) {
          message = 'time for your final glass of water before sleep! 🌙';
        }

        await Notifications.scheduleNotificationAsync({
          content: {
            title: 'Water and Wellness Reminder App',
            body: `${firstName}, it's ${formattedTime}, ${message}`,
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
            hour: currentHour,
            minute: wakeM,
            repeats: true,
          },
        });
        currentHour += frequency;
      }
    } catch (e) {
      console.error('Error scheduling notifications:', e);
    }
  };

  const handleSave = async (newAvatarUrl = avatarUrl, newNotificationsEnabled = notificationsEnabled, skipNotificationFeedback = true) => {
    if (!user) return;
    setLoading(true);

    try {
      const { error } = await supabase
        .from('user_profiles')
        .update({
          full_name: fullName,
          daily_goal: parseInt(dailyGoal) || 2000,
          avatar_url: newAvatarUrl,
          wake_time: wakeTime.toTimeString().split(' ')[0],
          sleep_time: sleepTime.toTimeString().split(' ')[0],
          notifications_enabled: newNotificationsEnabled,
        })
        .eq('id', user.id);

      if (error) throw error;
      
      await scheduleAllNotifications(newNotificationsEnabled, !skipNotificationFeedback);
      await refreshProfile();
      if (Platform.OS !== 'web' && newAvatarUrl === avatarUrl) {
         Alert.alert('Success', 'Profile updated successfully!');
      }

    } catch (error) {
      console.error('Error saving profile:', error);
      Alert.alert('Error', 'Failed to update profile.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;

    const performDeletion = async () => {
      try {
        setLoading(true);
        
        // 1. Cancel all notifications
        if (Platform.OS !== 'web') {
          await Notifications.cancelAllScheduledNotificationsAsync();
        }

        // 2. Delete user profile (cascading deletes logs in DB if configured, otherwise manual delete needed)
        // For safety, let's delete logs first just in case cascade isn't set up
        await supabase
          .from('water_logs')
          .delete()
          .eq('user_id', user.id);

        const { error } = await supabase
          .from('user_profiles')
          .delete()
          .eq('id', user.id);

        if (error) throw error;

        // 3. Sign out
        await signOut();
        router.replace('/splash');
      } catch (error) {
        console.error('Error deleting account:', error);
        Alert.alert('Error', 'Failed to delete account. Please try again.');
        setLoading(false);
      }
    };

    if (Platform.OS === 'web') {
      const confirm1 = window.confirm('Are you absolutely sure you want to delete your account? This will erase all your data.');
      if (confirm1) {
        const confirm2 = window.confirm('This action cannot be undone. Final confirmation: Delete account?');
        if (confirm2) performDeletion();
      }
    } else {
      Alert.alert(
        'Delete Account',
        'Are you absolutely sure? This will permanently erase all your hydration logs and settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          { 
            text: 'Delete Everything', 
            style: 'destructive',
            onPress: () => {
              Alert.alert(
                'Final Warning',
                'This action is irreversible. Delete your account now?',
                [
                  { text: 'Keep My Account', style: 'cancel' },
                  { text: 'Yes, Delete', style: 'destructive', onPress: performDeletion }
                ]
              );
            }
          }
        ]
      );
    }
  };

  return (
    <LinearGradient colors={['#7dd3fc', '#0ea5e9', '#0284c7']} style={styles.container}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={styles.avatarContainer}>
          {uploading ? (
             <View style={[styles.avatarPlaceholder, {backgroundColor: '#e0f2fe'}]}>
               <ActivityIndicator color="#0ea5e9" size="large" />
             </View>
          ) : avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <User size={48} color="#94a3b8" />
            </View>
          )}
          
          <TouchableOpacity style={styles.editAvatarButton} onPress={handlePickImage} disabled={uploading}>
            <Camera size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        <Text style={[styles.title, {color: '#fff'}]}>Your Profile</Text>
        <Text style={[styles.subtitle, {color: '#e0f2fe'}]}>{user?.email}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Personal Info</Text>
        
        <AuthInput
          label="Full Name"
          value={fullName}
          onChangeText={setFullName}
          placeholder="Enter your full name"
        />

        <AuthInput
          label="Daily Goal (ml)"
          value={dailyGoal}
          onChangeText={setDailyGoal}
          placeholder="e.g. 3000"
          keyboardType="numeric"
        />

        <View style={styles.settingItem}>
          <View style={styles.settingLabelRow}>
            <Clock size={20} color="#64748b" />
            <Text style={styles.settingLabel}>Wake Up Time</Text>
          </View>
          {Platform.OS === 'web' ? (
            <input
              type="time"
              value={wakeTime.toTimeString().slice(0, 5)}
              onChange={(e) => {
                const [h, m] = e.target.value.split(':');
                const d = new Date(wakeTime);
                d.setHours(parseInt(h, 10), parseInt(m, 10));
                setWakeTime(d);
              }}
              style={webInputStyle}
            />
          ) : (
            <Text style={styles.timeValue}>{wakeTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
          )}
        </View>

        <View style={styles.settingItem}>
          <View style={styles.settingLabelRow}>
            <Moon size={20} color="#64748b" />
            <Text style={styles.settingLabel}>Sleep Time</Text>
          </View>
          {Platform.OS === 'web' ? (
            <input
              type="time"
              value={sleepTime.toTimeString().slice(0, 5)}
              onChange={(e) => {
                const [h, m] = e.target.value.split(':');
                const d = new Date(sleepTime);
                d.setHours(parseInt(h, 10), parseInt(m, 10));
                setSleepTime(d);
              }}
              style={webInputStyle}
            />
          ) : (
            <Text style={styles.timeValue}>{sleepTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
          )}
        </View>

        <TouchableOpacity 
          style={styles.settingItem} 
          onPress={() => {
            const newValue = !notificationsEnabled;
            setNotificationsEnabled(newValue);
            handleSave(avatarUrl, newValue, false);
          }}
        >
          <View style={styles.settingLabelRow}>
            <Bell size={20} color="#64748b" />
            <Text style={styles.settingLabel}>Enable Notifications</Text>
          </View>
          <View style={[styles.toggle, notificationsEnabled && styles.toggleActive]}>
            <View style={[styles.toggleDot, notificationsEnabled && styles.toggleDotActive]} />
          </View>
        </TouchableOpacity>

        <Button
          title="Save Changes"
          onPress={() => handleSave(avatarUrl, notificationsEnabled, true)}
          loading={loading}
          style={styles.saveButton}
        />
      </View>

      <TouchableOpacity 
        style={styles.signOutButton} 
        onPress={async () => {
          if (Platform.OS !== 'web') {
            await Notifications.cancelAllScheduledNotificationsAsync();
          }
          await signOut();
          router.replace('/splash');
        }}
      >
        <LogOut size={20} color="#ef4444" />
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={styles.deleteAccountButton} 
        onPress={handleDeleteAccount}
        disabled={loading}
      >
        <Text style={[styles.deleteAccountText, {color: '#e0f2fe'}]}>Delete Account</Text>
      </TouchableOpacity>
      
    </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 24,
    paddingTop: 60,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 20,
  },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  avatarImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: '#fff',
  },
  editAvatarButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#0ea5e9',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#fff',
    shadowColor: '#0ea5e9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#64748b',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 20,
  },
  saveButton: {
    marginTop: 8,
    backgroundColor: '#0ea5e9',
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    backgroundColor: '#fee2e2',
    borderRadius: 16,
    marginBottom: 40,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ef4444',
    marginLeft: 8,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  settingLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingLabel: {
    fontSize: 16,
    fontWeight: '500',
    color: '#334155',
    marginLeft: 12,
  },
  timeValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0ea5e9',
  },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
    padding: 2,
  },
  toggleActive: {
    backgroundColor: '#0ea5e9',
  },
  toggleDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  toggleDotActive: {
    transform: [{ translateX: 20 }],
  },
  deleteAccountButton: {
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 40,
    opacity: 0.5,
  },
  deleteAccountText: {
    fontSize: 13,
    color: '#94a3b8',
    textDecorationLine: 'underline',
    fontWeight: '500',
  },
});
