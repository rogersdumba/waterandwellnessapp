import { Tabs } from 'expo-router';
import { Home, History, Bell, User } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useState, useEffect } from 'react';
import { Platform } from 'react-native';

export default function TabLayout() {
  const { profile } = useAuth();
  const [remainingCount, setRemainingCount] = useState<number | null>(null);

  useEffect(() => {
    const calculateBadge = () => {
      if (profile?.wake_time && profile?.sleep_time && profile?.notifications_enabled) {
        const now = new Date();
        const currentMins = now.getHours() * 60 + now.getMinutes();
        
        const [wakeH, wakeM] = profile.wake_time.split(':').map(Number);
        const [sleepH, sleepM] = profile.sleep_time.split(':').map(Number);
        const wakeMins = wakeH * 60 + wakeM;
        const sleepMins = sleepH * 60 + sleepM;
        const freq = profile.reminder_frequency || 2;

        let count = 0;
        
        // Wake up reminder
        if (wakeMins > currentMins) count++;

        // Interval reminders
        let remMins = wakeMins + (freq * 60);
        while (remMins < sleepMins) {
          if (remMins > currentMins) count++;
          remMins += freq * 60;
        }

        // Sleep reminder
        if (sleepMins > currentMins) count++;

        setRemainingCount(count > 0 ? count : null);
      } else {
        setRemainingCount(null);
      }
    };

    calculateBadge();
    const interval = setInterval(calculateBadge, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [profile]);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#0ea5e9',
        tabBarInactiveTintColor: '#94a3b8',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 0,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 12,
          height: Platform.OS === 'ios' ? 88 : 72,
          elevation: 10,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.1,
          shadowRadius: 10,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ size, color }) => <Home size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarIcon: ({ size, color }) => (
            <History size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="reminders"
        options={{
          title: 'Reminders',
          tabBarIcon: ({ size, color }) => <Bell size={size} color={color} />,
          tabBarBadge: remainingCount || undefined,
          tabBarBadgeStyle: {
            backgroundColor: '#ef4444',
            fontSize: 10,
          }
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ size, color }) => <User size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
