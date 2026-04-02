import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  Alert,
  TextInput,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/Button';
import { AuthInput } from '@/components/AuthInput';
import { Droplet, Target, Clock, Bell, ChevronRight, ChevronLeft } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Notifications from 'expo-notifications';
import { ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export default function OnboardingScreen() {
  const router = useRouter();
  const { user, refreshProfile, loading: authLoading } = useAuth();
  const [step, setStep] = useState(1);
  const [dailyGoal, setDailyGoal] = useState(2500);
  const [showCustomGoal, setShowCustomGoal] = useState(false);
  const [wakeTime, setWakeTime] = useState(new Date());
  const [sleepTime, setSleepTime] = useState(new Date());
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [loading, setLoading] = useState(false);
  const [showWakeTimePicker, setShowWakeTimePicker] = useState(false);
  const [showSleepTimePicker, setShowSleepTimePicker] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [user, authLoading]);

  useEffect(() => {
    const wake = new Date();
    wake.setHours(7, 0, 0, 0);
    setWakeTime(wake);

    const sleep = new Date();
    sleep.setHours(22, 0, 0, 0);
    setSleepTime(sleep);
  }, []);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const handleComplete = async () => {
    if (!user) return;
    setLoading(true);

    try {
      let finalNotificationsEnabled = notificationsEnabled;

      if (finalNotificationsEnabled) {
        try {
          if (Platform.OS === 'web') {
            if (typeof window !== 'undefined' && 'Notification' in window) {
              if (window.Notification.permission === 'default') {
                const permission = await window.Notification.requestPermission();
                if (permission !== 'granted') finalNotificationsEnabled = false;
              } else if (window.Notification.permission !== 'granted') {
                finalNotificationsEnabled = false;
              }
            }
          } else {
            const { status } = await Notifications.requestPermissionsAsync();
            if (status !== 'granted') finalNotificationsEnabled = false;
          }
        } catch (notifError) {
          console.error('Notification permission error:', notifError);
          finalNotificationsEnabled = false;
        }
      }

      const wakeTimeStr = wakeTime.toTimeString().split(' ')[0];
      const sleepTimeStr = sleepTime.toTimeString().split(' ')[0];

      const { error } = await supabase
        .from('user_profiles')
        .upsert({
          id: user.id,
          email: user.email,
          daily_goal: dailyGoal,
          wake_time: wakeTimeStr,
          sleep_time: sleepTimeStr,
          reminder_frequency: 2,
          notifications_enabled: finalNotificationsEnabled,
          onboarding_completed: true,
        });

      if (error) throw error;
      await refreshProfile();
      router.replace('/(tabs)');
    } catch (error: any) {
      console.error('Error completing onboarding:', error);
      Alert.alert('Error', error.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const renderWelcome = () => (
    <View style={styles.stepContainer}>
      <View style={styles.glassCard}>
        <View style={[styles.iconContainer, { backgroundColor: '#e0f2fe' }]}>
          <Droplet size={64} color="#0ea5e9" fill="#0ea5e9" fillOpacity={0.2} />
        </View>
        <Text style={styles.stepTitle}>Welcome to Wellness</Text>
        <Text style={styles.stepDescription}>
          Transform your health with smart hydration tracking and personalized wellness reminders.
        </Text>
        <TouchableOpacity style={styles.primaryButton} onPress={() => setStep(2)}>
          <LinearGradient colors={['#38bdf8', '#0284c7']} style={styles.buttonGradient}>
            <Text style={styles.buttonText}>Get Started</Text>
            <ChevronRight size={20} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderStep1 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.glassCard}>
        <View style={[styles.iconContainer, { backgroundColor: '#f0fdf4' }]}>
          <Target size={48} color="#22c55e" />
        </View>
        <Text style={styles.stepTitle}>Daily Hydration Goal</Text>
        <Text style={styles.stepDescription}>
          We recommend at least 2500ml for optimal health.
        </Text>

        <View style={styles.goalOptions}>
          {[1500, 2000, 2500, 3000].map((goal) => (
            <TouchableOpacity
              key={goal}
              style={[
                styles.goalOption,
                dailyGoal === goal && styles.goalOptionSelected,
              ]}
              onPress={() => {
                setDailyGoal(goal);
                setShowCustomGoal(false);
              }}
            >
              <Text
                style={[
                  styles.goalOptionText,
                  dailyGoal === goal && styles.goalOptionTextSelected,
                ]}
              >
                {goal}ml
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity 
          style={styles.customLink}
          onPress={() => setShowCustomGoal(!showCustomGoal)}
        >
          <Text style={styles.customLinkText}>
            {showCustomGoal ? "Use presets" : "Enter custom amount"}
          </Text>
        </TouchableOpacity>

        {showCustomGoal && (
          <View style={styles.customInputWrapper}>
            <TextInput
              style={styles.customInput}
              value={dailyGoal.toString()}
              onChangeText={(v) => setDailyGoal(parseInt(v) || 0)}
              keyboardType="numeric"
              placeholder="Enter ml..."
              placeholderTextColor="#94a3b8"
            />
          </View>
        )}

        <View style={styles.footerNav}>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => setStep(1)}>
            <Text style={styles.secondaryButtonText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryButtonHalf} onPress={() => setStep(3)}>
            <LinearGradient colors={['#38bdf8', '#0284c7']} style={styles.buttonGradient}>
              <Text style={styles.buttonText}>Next</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderStep2 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.glassCard}>
        <View style={[styles.iconContainer, { backgroundColor: '#fff7ed' }]}>
          <Clock size={48} color="#f97316" />
        </View>
        <Text style={styles.stepTitle}>Your Daily Rhythm</Text>
        <Text style={styles.stepDescription}>
          When should we start and stop your hydration reminders?
        </Text>

        <View style={styles.timeSectionWrapper}>
          <View style={styles.timeItem}>
            <Text style={styles.timeLabel}>Wake Up</Text>
            {Platform.OS === 'web' ? (
              <input
                type="time"
                value={wakeTime.toTimeString().slice(0, 5)}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(':');
                  const d = new Date(wakeTime);
                  d.setHours(parseInt(h), parseInt(m));
                  setWakeTime(d);
                }}
                className="web-time-input"
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 12,
                  fontSize: 16,
                  color: '#0f172a',
                  width: '100%',
                  background: '#f8fafc'
                }}
              />
            ) : (
              <TouchableOpacity style={styles.mobileTimeBtn} onPress={() => setShowWakeTimePicker(true)}>
                <Text style={styles.mobileTimeText}>{formatTime(wakeTime)}</Text>
              </TouchableOpacity>
            )}
            {showWakeTimePicker && Platform.OS !== 'web' && (
              <DateTimePicker
                value={wakeTime}
                mode="time"
                onChange={(e, d) => {
                  setShowWakeTimePicker(false);
                  if (d) setWakeTime(d);
                }}
              />
            )}
          </View>

          <View style={styles.timeItem}>
            <Text style={styles.timeLabel}>Sleep Mode</Text>
            {Platform.OS === 'web' ? (
              <input
                type="time"
                value={sleepTime.toTimeString().slice(0, 5)}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(':');
                  const d = new Date(sleepTime);
                  d.setHours(parseInt(h), parseInt(m));
                  setSleepTime(d);
                }}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 12,
                  fontSize: 16,
                  color: '#0f172a',
                  width: '100%',
                  background: '#f8fafc'
                }}
              />
            ) : (
              <TouchableOpacity style={styles.mobileTimeBtn} onPress={() => setShowSleepTimePicker(true)}>
                <Text style={styles.mobileTimeText}>{formatTime(sleepTime)}</Text>
              </TouchableOpacity>
            )}
            {showSleepTimePicker && Platform.OS !== 'web' && (
              <DateTimePicker
                value={sleepTime}
                mode="time"
                onChange={(e, d) => {
                  setShowSleepTimePicker(false);
                  if (d) setSleepTime(d);
                }}
              />
            )}
          </View>
        </View>

        <View style={styles.footerNav}>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => setStep(2)}>
            <Text style={styles.secondaryButtonText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryButtonHalf} onPress={() => setStep(4)}>
            <LinearGradient colors={['#38bdf8', '#0284c7']} style={styles.buttonGradient}>
              <Text style={styles.buttonText}>Next</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderStep3 = () => (
    <View style={styles.stepContainer}>
      <View style={styles.glassCard}>
        <View style={[styles.iconContainer, { backgroundColor: '#f5f3ff' }]}>
          <Bell size={48} color="#8b5cf6" />
        </View>
        <Text style={styles.stepTitle}>Smart Reminders</Text>
        <Text style={styles.stepDescription}>
          Stay on track with gentle nudges when it's time to drink.
        </Text>

        <TouchableOpacity
          style={[styles.toggleCard, notificationsEnabled && styles.toggleCardActive]}
          onPress={() => setNotificationsEnabled(!notificationsEnabled)}
        >
          <View style={[styles.toggleBullet, notificationsEnabled && styles.toggleBulletActive]} />
          <Text style={[styles.toggleLabel, notificationsEnabled && styles.toggleLabelActive]}>
            {notificationsEnabled ? 'Reminders ON' : 'Reminders OFF'}
          </Text>
        </TouchableOpacity>

        <View style={styles.footerNav}>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => setStep(3)}>
            <Text style={styles.secondaryButtonText}>Back</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.primaryButtonHalf} onPress={handleComplete} disabled={loading}>
            <LinearGradient colors={['#10b981', '#059669']} style={styles.buttonGradient}>
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.buttonText}>Finish</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  if (authLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#ffffff" />
      </View>
    );
  }

  return (
    <LinearGradient colors={['#7dd3fc', '#0ea5e9', '#0284c7']} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Droplet size={28} color="#fff" fill="#fff" fillOpacity={0.3} />
          <Text style={styles.appName}>Water & Wellness</Text>
        </View>

        <View style={styles.progressBar}>
          {[1, 2, 3, 4].map((s) => (
            <View
              key={s}
              style={[
                styles.progressSegment,
                s === step && styles.segmentActive,
                s < step && styles.segmentComplete,
              ]}
            />
          ))}
        </View>

        {step === 1 && renderWelcome()}
        {step === 2 && renderStep1()}
        {step === 3 && renderStep2()}
        {step === 4 && renderStep3()}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    minHeight: Dimensions.get('window').height,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0ea5e9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  appName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#fff',
    marginLeft: 10,
    letterSpacing: -0.5,
  },
  progressBar: {
    flexDirection: 'row',
    height: 4,
    gap: 8,
    marginBottom: 40,
    paddingHorizontal: 10,
  },
  progressSegment: {
    flex: 1,
    height: '100%',
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  segmentActive: {
    backgroundColor: '#fff',
  },
  segmentComplete: {
    backgroundColor: '#10b981',
  },
  stepContainer: {
    flex: 1,
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 32,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.15,
    shadowRadius: 30,
    elevation: 10,
  },
  iconContainer: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  stepTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
    textAlign: 'center',
  },
  stepDescription: {
    fontSize: 16,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  primaryButton: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  primaryButtonHalf: {
    flex: 2,
    borderRadius: 16,
    overflow: 'hidden',
  },
  secondaryButton: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748b',
  },
  buttonGradient: {
    flexDirection: 'row',
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  goalOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  goalOption: {
    width: (width - 136) / 2,
    paddingVertical: 20,
    borderRadius: 20,
    backgroundColor: '#f8fafc',
    borderWidth: 2,
    borderColor: '#f1f5f9',
    alignItems: 'center',
  },
  goalOptionSelected: {
    borderColor: '#0ea5e9',
    backgroundColor: '#f0f9ff',
  },
  goalOptionText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#64748b',
  },
  goalOptionTextSelected: {
    color: '#0ea5e9',
  },
  customLink: {
    marginBottom: 24,
  },
  customLinkText: {
    color: '#0ea5e9',
    fontWeight: '600',
    fontSize: 15,
  },
  customInputWrapper: {
    width: '100%',
    marginBottom: 24,
  },
  customInput: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 16,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    color: '#0f172a',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  timeSectionWrapper: {
    width: '100%',
    gap: 20,
    marginBottom: 32,
  },
  timeItem: {
    width: '100%',
  },
  timeLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  mobileTimeBtn: {
    backgroundColor: '#f8fafc',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  mobileTimeText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0ea5e9',
  },
  toggleCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 20,
    borderRadius: 20,
    marginBottom: 32,
    borderWidth: 2,
    borderColor: '#f1f5f9',
    gap: 16,
  },
  toggleCardActive: {
    borderColor: '#0ea5e9',
    backgroundColor: '#f0f9ff',
  },
  toggleBullet: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#cbd5e1',
  },
  toggleBulletActive: {
    backgroundColor: '#0ea5e9',
    borderWidth: 4,
    borderColor: '#fff',
  },
  toggleLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#64748b',
  },
  toggleLabelActive: {
    color: '#0ea5e9',
  },
  footerNav: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 12,
  }
});

