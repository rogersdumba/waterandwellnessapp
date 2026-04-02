import React, { useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Dimensions, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { Droplet } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

export default function SplashScreen() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();

  useEffect(() => {
    // Wait for the auth loading process to fully settle
    if (!loading) {
      const timer = setTimeout(() => {
        if (!user) {
          router.replace('/login');
        } else if (!profile?.onboarding_completed) {
          // Double check if it's just a lag in profile loading
          router.replace('/onboarding');
        } else {
          router.replace('/(tabs)');
        }
      }, 2000); // Slightly shorter delay for a crisper feel

      return () => clearTimeout(timer);
    }
  }, [user, profile, loading]);

  return (
    <LinearGradient colors={['#7dd3fc', '#0ea5e9', '#0284c7']} style={styles.container}>
      <View style={styles.glassContainer}>
        <View style={styles.iconContainer}>
          <Droplet size={64} color="#0284c7" fill="#0284c7" fillOpacity={0.2} />
        </View>
        <Text style={styles.title}>Water and Wellness</Text>
        <Text style={styles.subtitle}>Stay Hydrated, Stay Healthy</Text>
        <ActivityIndicator size="large" color="#ffffff" style={styles.loader} />
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassContainer: {
    width: width * 0.85,
    padding: 40,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.1,
    shadowRadius: 30,
    elevation: 10,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 12,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 18,
    color: '#e0f2fe',
    marginBottom: 48,
    textAlign: 'center',
    fontWeight: '500',
  },
  loader: {
    marginTop: 20,
  },
});

