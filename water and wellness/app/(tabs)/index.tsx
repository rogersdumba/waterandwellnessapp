import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  Dimensions,
  Platform,
  Alert,
  Animated,
  Easing,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { WellnessTip } from '@/types/database';
import { MapPin, Clock, Droplet } from 'lucide-react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const BANNER_IMAGES = [
  require('@/assets/images/banner1.png'),
  require('@/assets/images/banner2.png'),
  require('@/assets/images/banner3.png'),
  require('@/assets/images/banner4.png'),
];

const BANNER_TEXTS = [
  { badge: 'REFRESH', title: 'Pure Hydration' },
  { badge: 'ENERGY', title: 'Natural Vitality' },
  { badge: 'GLOW', title: 'Radiant Wellness' },
  { badge: 'FOCUS', title: 'Mental Clarity' },
];

const FlowerCelebration = ({ visible, onComplete }: { visible: boolean; onComplete: () => void }) => {
  const [flowers] = useState(() => 
    Array.from({ length: 20 }).map((_, i) => ({
      id: i,
      x: Math.random() * width,
      delay: Math.random() * 2000,
      anim: new Animated.Value(0),
      emoji: ['🌸', '🌺', '🌷', '🌹', '🌻', '🌼'][Math.floor(Math.random() * 6)],
      size: Math.random() * 20 + 20,
    }))
  );

  useEffect(() => {
    if (visible) {
      Animated.parallel(
        flowers.map(f => 
          Animated.sequence([
            Animated.delay(f.delay),
            Animated.timing(f.anim, {
              toValue: 1,
              duration: 3000,
              easing: Easing.out(Easing.exp),
              useNativeDriver: true,
            })
          ])
        )
      ).start(() => {
        setTimeout(onComplete, 1000);
      });
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {flowers.map(f => (
        <Animated.Text
          key={f.id}
          style={[
            {
              position: 'absolute',
              left: f.x,
              fontSize: f.size,
              transform: [
                {
                  translateY: f.anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-50, Dimensions.get('window').height + 50],
                  }),
                },
                {
                  rotate: f.anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg'],
                  }),
                },
              ],
              opacity: f.anim.interpolate({
                inputRange: [0, 0.8, 1],
                outputRange: [1, 1, 0],
              }),
            }
          ]}
        >
          {f.emoji}
        </Animated.Text>
      ))}
    </View>
  );
};

export default function HomeScreen() {
  const { user, profile } = useAuth();
  const [todayIntake, setTodayIntake] = useState(0);
  const [logCount, setLogCount] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tip, setTip] = useState<WellnessTip | null>(null);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const [celebratedToday, setCelebratedToday] = useState(false);
  const [now, setNow] = useState(new Date());  // renamed to avoid conflict
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    loadTodayIntake();
    loadDailyTip();

    const bannerInterval = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % BANNER_IMAGES.length);
    }, 5000);

    const tipInterval = setInterval(() => {
      loadDailyTip();
    }, 120000);

    // Update 'currentTime' every minute to re-evaluate passed reminders
    const clockInterval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    return () => {
      clearInterval(bannerInterval);
      clearInterval(tipInterval);
      clearInterval(clockInterval);
    };
  }, [user, profile]);

  useEffect(() => {
    const checkCelebration = async () => {
      const today = new Date().toISOString().split('T')[0];
      const nextRem = getNextReminderTime();
      
      if (isGoalReached && nextRem === 'Done for Today' && !celebratedToday) {
        // Check local storage or state to see if we've already celebrated today for this session
        setShowCelebration(true);
        setCelebratedToday(true);
      }
    };
    checkCelebration();
  }, [todayIntake, profile]);

  const loadTodayIntake = async () => {
    if (!user) return;
    try {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('water_logs')
        .select('amount')
        .eq('user_id', user.id)
        .eq('date', today);

      if (error) throw error;
      const total = data?.reduce((sum, log) => sum + log.amount, 0) || 0;
      setTodayIntake(total);
      setLogCount(data?.length || 0);
    } catch (error) {
      console.error('Error loading today intake:', error);
    }
  };

  // Counts how many reminder time slots have passed today
  const getPassedReminderCount = () => {
    if (!profile?.notifications_enabled) return 999; // No reminders = always allow
    if (!profile?.wake_time || !profile?.sleep_time) return 0;

    const currentMins = currentTime.getHours() * 60 + currentTime.getMinutes();
    const [wakeH, wakeM] = profile.wake_time.split(':').map(Number);
    const [sleepH, sleepM] = profile.sleep_time.split(':').map(Number);
    const wakeMins = wakeH * 60 + wakeM;
    const sleepMins = sleepH * 60 + sleepM;
    const freq = profile.reminder_frequency || 2;

    let count = 0;
    // Wake up reminder
    if (currentMins >= wakeMins) count++;
    // Interval reminders
    let remMins = wakeMins + (freq * 60);
    while (remMins < sleepMins) {
      if (currentMins >= remMins) count++;
      remMins += freq * 60;
    }
    // Sleep reminder
    if (currentMins >= sleepMins) count++;

    return count;
  };

  const loadDailyTip = async () => {
    try {
      const { data, error } = await supabase
        .from('wellness_tips')
        .select('*');

      if (error) throw error;

      const defaultTips = [
        { title: 'Hydrate for Focus', description: 'Even mild dehydration can lead to brain fog and reduced concentration.' },
        { title: 'The Glowing Skin Secret', description: 'Drinking enough water keeps your skin hydrated from within, promoting a healthy glow.' },
        { title: 'Boost Your Metabolism', description: 'Drinking cold water can slightly increase your metabolic rate.' },
        { title: 'Natural Energy Lift', description: 'Fatigue is often the first sign of dehydration. Try water before caffeine.' },
        { title: 'Aid Your Digestion', description: 'Water is essential for a healthy digestive system and prevents constipation.' },
        { title: 'Prevent Headaches', description: 'Stay ahead of tension headaches by drinking water consistently.' },
      ];

      const tipsToUse = (data && data.length > 0) ? data : defaultTips;
      const totalTips = tipsToUse.length;
      const now = new Date();
      
      // Calculate 2-minute intervals since start of day
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const minsSinceStart = Math.floor((now.getTime() - startOfDay) / (1000 * 60));
      const intervalIndex = Math.floor(minsSinceStart / 2);
      
      const dayStr = now.toDateString();
      
      let hash = 0;
      for (let i = 0; i < dayStr.length; i++) {
        hash = (hash << 5) - hash + dayStr.charCodeAt(i);
        hash |= 0;
      }
      
      const index = (Math.abs(hash) + intervalIndex) % totalTips;
      setTip(tipsToUse[index] as WellnessTip);
    } catch (error) {
      console.error('Error loading tip:', error);
    }
  };

  const handleAddWater = async (amount: number) => {
    if (!user || loading || isGoalReached || !canLogWater) return;
    
    // Calculate remaining amount to reach goal
    const remaining = dailyGoal - todayIntake;
    if (remaining <= 0) return;

    // Cap the intake so it doesn't exceed the goal
    const finalAmount = Math.min(amount, remaining);

    setLoading(true);
    try {
      const now = new Date();
      const today = now.toISOString().split('T')[0];

      const { error } = await supabase.from('water_logs').insert({
        user_id: user.id,
        amount: finalAmount,
        timestamp: now.toISOString(),
        date: today,
      });

      if (error) throw error;
      const newIntake = todayIntake + finalAmount;
      setTodayIntake(newIntake);
      setLogCount(prev => prev + 1);
    } catch (error) {
      console.error('Error adding water:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadTodayIntake(), loadDailyTip()]);
    setRefreshing(false);
  };

  const dailyGoal = profile?.daily_goal || 2500;
  const progress = Math.min((todayIntake / dailyGoal) * 100, 100);
  const radius = 80;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  // These must be defined AFTER dailyGoal
  const isGoalReached = todayIntake >= dailyGoal;
  const passedReminderCount = getPassedReminderCount();
  const canLogWater = !isGoalReached && (logCount < passedReminderCount);

  const getNextReminderTime = () => {
    if (!profile?.notifications_enabled) return 'Off';
    const now = new Date();
    const currentHour = now.getHours();
    const currentMin = now.getMinutes();
    const currentTimeInMins = currentHour * 60 + currentMin;

    if (!profile.wake_time || !profile.sleep_time) return '...';

    const [wakeH, wakeM] = profile.wake_time.split(':').map(Number);
    const [sleepH, sleepM] = profile.sleep_time.split(':').map(Number);
    const wakeMins = wakeH * 60 + wakeM;
    const sleepMins = sleepH * 60 + sleepM;
    const freq = profile.reminder_frequency || 2;

    // Start with wake up
    if (currentTimeInMins < wakeMins) {
      return formatTimeStripped(profile.wake_time);
    }

    // Interval reminders
    let nextMins = wakeMins;
    while (nextMins <= currentTimeInMins && nextMins < sleepMins) {
      nextMins += freq * 60;
    }

    if (nextMins > sleepMins && currentTimeInMins < sleepMins) {
      return formatTimeStripped(profile.sleep_time);
    }

    if (nextMins > sleepMins) return 'Done for Today';

    const h = Math.floor(nextMins / 60);
    const m = nextMins % 60;
    const d = new Date();
    d.setHours(h, m, 0, 0);
    
    return d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getGreeting = () => {
    const hour = currentTime.getHours();
    if (hour >= 5 && hour < 12) return 'Good Morning';
    if (hour >= 12 && hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  const formatTimeStripped = (timeStr: string) => {
    const [h, m] = timeStr.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  // isGoalReached is now defined above in the correct order
  const nextReminder = getNextReminderTime();

  return (
    <LinearGradient colors={['#7dd3fc', '#0ea5e9', '#0284c7']} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
      >
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Droplet size={32} color="#fff" fill="#fff" fillOpacity={0.2} strokeWidth={2.5} />
          </View>
        </View>

        <View style={styles.bannerContainer}>
          <Image
            source={BANNER_IMAGES[bannerIndex]}
            style={styles.bannerImage}
            resizeMode="cover"
          />
          <LinearGradient 
            colors={['transparent', 'rgba(0,0,0,0.5)']} 
            style={styles.bannerGradient}
          />
          <View style={styles.bannerOverlay}>
             <View style={styles.bannerBadgeContainer}>
                <Text style={styles.bannerBadgeText}>{BANNER_TEXTS[bannerIndex].badge}</Text>
             </View>
             <Text style={styles.bannerTitleText}>{BANNER_TEXTS[bannerIndex].title}</Text>
          </View>
          
          <View style={styles.bannerDots}>
            {BANNER_IMAGES.map((_, i) => (
              <View key={i} style={[styles.bannerDot, bannerIndex === i && styles.activeDot]} />
            ))}
          </View>
        </View>

        <View style={styles.greetingContainer}>
          <Text style={styles.greeting}>{getGreeting()}, {profile?.full_name || 'User'}!</Text>
          <Text style={styles.greetingSubtitle}>Stay Hydrated & Healthy!</Text>
        </View>

        <View style={styles.mainCard}>
          <View style={styles.goalHeader}>
            <Text style={styles.goalTitle}>Today's Goal ∨</Text>
            <Text style={styles.goalAmount}>{(todayIntake / 1000).toFixed(1)} L <Text style={styles.goalTarget}>/ {(dailyGoal / 1000).toFixed(1)} L</Text></Text>
          </View>

          <View style={styles.progressContainer}>
            <View style={styles.progressCircleBg}>
              <Svg width={radius * 2 + strokeWidth} height={radius * 2 + strokeWidth}>
                <Defs>
                  <SvgLinearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#38bdf8" stopOpacity="1" />
                    <Stop offset="1" stopColor="#0284c7" stopOpacity="1" />
                  </SvgLinearGradient>
                </Defs>
                <Circle
                  cx={radius + strokeWidth / 2}
                  cy={radius + strokeWidth / 2}
                  r={radius}
                  stroke="#e0f2fe"
                  strokeWidth={strokeWidth}
                  fill="#ffffff"
                />
                <Circle
                  cx={radius + strokeWidth / 2}
                  cy={radius + strokeWidth / 2}
                  r={radius}
                  stroke="url(#grad)"
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  transform={`rotate(90, ${radius + strokeWidth / 2}, ${radius + strokeWidth / 2})`}
                />
              </Svg>
              <View style={styles.progressTextContainer}>
                <Text style={styles.progressPercentage}>{(todayIntake / 1000).toFixed(1)}<Text style={{fontSize: 20}}>L</Text></Text>
              </View>
            </View>
          </View>

          <View style={styles.quickAddRow}>
            {[
              { label: '250ml', amount: 250 },
              { label: '500ml', amount: 500 },
              { label: '750ml', amount: 750 },
              { label: '1000ml', amount: 1000 },
            ].map((btn, index) => (
              <TouchableOpacity
                key={index}
                style={[styles.quickAddButton, (!canLogWater || isGoalReached) && styles.disabledQuickAdd]}
                onPress={() => handleAddWater(btn.amount)}
                disabled={loading || !canLogWater || isGoalReached}
              >
                <Text style={[styles.quickAddButtonText, (!canLogWater || isGoalReached) && styles.disabledQuickAddText]}>{btn.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoCardRow}>
            <Clock size={24} color={isGoalReached ? "#10b981" : "#0284c7"} />
            <View style={styles.infoCardTextContent}>
              <Text style={styles.infoCardTitle}>{isGoalReached ? "Goal Completed" : "Next Reminder"}</Text>
              <Text style={styles.infoCardDescription}>
                {isGoalReached 
                  ? "Congratulations! You're fully hydrated for today! 🎊" 
                  : `${nextReminder} Time To Drink Water!`}
              </Text>
            </View>
            <View style={[styles.iconCircle, isGoalReached && {backgroundColor: '#10b981'}]}>
               <MapPin size={20} color="#fff" />
            </View>
          </View>
        </View>

        {tip && (
          <View style={[styles.infoCard, {marginBottom: 20}]}>
             <View style={styles.infoCardRow}>
                <Text style={{fontSize: 24}}>🌱</Text>
                <View style={[styles.infoCardTextContent, {marginLeft: 12}]}>
                  <Text style={styles.infoCardTitle}>Wellness Tips</Text>
                  <Text style={[styles.infoCardDescription, {fontStyle: 'italic', fontSize: 13}]} numberOfLines={2}>{tip.title}</Text>
                </View>
             </View>
          </View>
        )}

        <TouchableOpacity 
          style={[styles.logButton, (!canLogWater || isGoalReached) && styles.disabledLogButton]} 
          onPress={() => handleAddWater(250)} 
          disabled={loading || !canLogWater || isGoalReached}
        >
          <LinearGradient 
            colors={
              isGoalReached 
                ? ['#94a3b8', '#64748b'] 
                : !canLogWater
                  ? ['#94a3b8', '#64748b']
                  : ['#38bdf8', '#0284c7']
            } 
            style={styles.logButtonGradient} 
            start={{ x: 0, y: 0 }} 
            end={{ x: 0, y: 1 }}
          >
            <Text style={styles.logButtonText}>
              {isGoalReached 
                ? 'Daily Goal Met 🎊' 
                : !canLogWater 
                  ? 'Wait for Next Reminder ⏰' 
                  : 'Log Water'}
            </Text>
          </LinearGradient>
        </TouchableOpacity>

      </ScrollView>

      <FlowerCelebration 
        visible={showCelebration} 
        onComplete={() => {
          setShowCelebration(false);
          if (Platform.OS === 'web') {
            window.alert('Congratulations! You have finished your daily goal and all reminders! 🌸🎊');
          } else {
            Alert.alert('Pure Hydration Achieved!', 'Congratulations! You have finished your daily goal and all reminders! 🌸🎊');
          }
        }} 
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 0,
    marginTop: 10,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#e0f2fe',
    fontWeight: '600',
    marginTop: 2,
  },
  bannerContainer: {
    width: '100%',
    height: 220,
    borderRadius: 24,
    marginVertical: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
    backgroundColor: '#fff',
  },
  bannerSlide: {
    width: width - 40,
    height: 220,
    borderRadius: 24,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
  },
  bannerGradient: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    height: '60%',
    borderRadius: 24,
  },
  bannerOverlay: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    padding: 20,
    borderRadius: 24,
  },
  bannerBadgeContainer: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  bannerBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  bannerTitleText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  bannerDots: {
    position: 'absolute',
    bottom: 12,
    right: 20,
    flexDirection: 'row',
    gap: 6,
  },
  bannerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  activeDot: {
    backgroundColor: '#fff',
    width: 16,
  },
  greetingContainer: {
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
  },
  greetingSubtitle: {
    fontSize: 14,
    color: '#e0f2fe',
    marginTop: 4,
  },
  mainCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  goalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  goalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 4,
  },
  goalAmount: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0f172a',
  },
  goalTarget: {
    fontSize: 20,
    fontWeight: '500',
    color: '#94a3b8',
  },
  progressContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  progressCircleBg: {
    shadowColor: '#0ea5e9',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 10,
    borderRadius: 100,
    backgroundColor: '#fff',
  },
  progressTextContainer: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressPercentage: {
    fontSize: 36,
    fontWeight: '800',
    color: '#0f172a',
  },
  quickAddRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  quickAddButton: {
    backgroundColor: '#f0f9ff',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e0f2fe',
    flex: 1,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  quickAddButtonText: {
    color: '#0284c7',
    fontWeight: '700',
    fontSize: 13,
  },
  disabledQuickAdd: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  disabledQuickAddText: {
    color: '#94a3b8',
  },
  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 5,
  },
  infoCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoCardTextContent: {
    flex: 1,
    marginLeft: 16,
  },
  infoCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  infoCardDescription: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#38bdf8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logButton: {
    width: '100%',
    shadowColor: '#0ea5e9',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  disabledLogButton: {
    shadowColor: '#94a3b8',
    opacity: 0.8,
  },
  logButtonGradient: {
    paddingVertical: 18,
    borderRadius: 100,
    alignItems: 'center',
  },
  logButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
  },
});
