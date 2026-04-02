import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { WaterLog } from '@/types/database';
import { Calendar, Droplet, TrendingUp } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface DailyLog {
  date: string;
  total: number;
  logs: WaterLog[];
}

interface WeeklySummary {
  date: string;
  dayName: string;
  amount: number;
}

export default function HistoryScreen() {
  const { user, profile } = useAuth();
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummary[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadHistory();
  }, [user]);

  const loadHistory = async () => {
    if (!user) return;

    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('water_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('date', thirtyDaysAgoStr)
        .order('timestamp', { ascending: false });

      if (error) throw error;

      const grouped = data?.reduce(
        (acc, log) => {
          const date = log.date;
          if (!acc[date]) {
            acc[date] = {
              date,
              total: 0,
              logs: [],
            };
          }
          acc[date].total += log.amount;
          acc[date].logs.push(log);
          return acc;
        },
        {} as Record<string, DailyLog>
      );

      const dailyArray = Object.values(grouped || {}) as DailyLog[];
      dailyArray.sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );

      setDailyLogs(dailyArray);

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

      const weeklyData: WeeklySummary[] = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });

        const dayData = dailyArray.find((d) => d.date === dateStr);
        weeklyData.push({
          date: dateStr,
          dayName,
          amount: dayData?.total || 0,
        });
      }

      setWeeklySummary(weeklyData);
    } catch (error) {
      console.error('Error loading history:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadHistory();
    setRefreshing(false);
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const maxAmount = Math.max(...weeklySummary.map((d) => d.amount), 1);
  const dailyGoal = profile?.daily_goal || 2500;

  return (
    <LinearGradient colors={['#7dd3fc', '#0ea5e9', '#0284c7']} style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />
        }
      >
        <View style={styles.header}>
          <Calendar size={32} color="#fff" />
          <Text style={styles.title}>History</Text>
          <Text style={styles.subtitle}>Track your hydration progress</Text>
        </View>

      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <TrendingUp size={20} color="#3b82f6" />
          <Text style={styles.chartTitle}>Weekly Summary</Text>
        </View>

        <View style={styles.chart}>
          {weeklySummary.map((day, index) => {
            const heightPercentage = (day.amount / Math.max(maxAmount, dailyGoal)) * 100;
            const metGoal = day.amount >= dailyGoal;

            return (
              <View key={index} style={styles.barContainer}>
                <Text style={styles.barAmount}>
                  {day.amount > 0 ? `${(day.amount / 1000).toFixed(1)}L` : ''}
                </Text>
                <View style={styles.barWrapper}>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: `${Math.max(heightPercentage, 2)}%`,
                        backgroundColor: metGoal ? '#10b981' : '#3b82f6',
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barLabel}>{day.dayName}</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.goalIndicator}>
          <View style={styles.goalDot} />
          <Text style={styles.goalText}>
            Daily Goal: {(dailyGoal / 1000).toFixed(1)}L
          </Text>
        </View>
      </View>

      <View style={styles.logsSection}>
        <Text style={styles.logsTitle}>Daily Logs</Text>

        {dailyLogs.length === 0 ? (
          <View style={styles.emptyState}>
            <Droplet size={48} color="#cbd5e1" />
            <Text style={styles.emptyText}>No water logs yet</Text>
            <Text style={styles.emptySubtext}>
              Start tracking your hydration from the home screen
            </Text>
          </View>
        ) : (
          dailyLogs.map((dayLog) => (
            <View key={dayLog.date} style={styles.dayCard}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayDate}>{formatDate(dayLog.date)}</Text>
                <View style={styles.dayTotalContainer}>
                  <Droplet size={16} color="#3b82f6" />
                  <Text style={styles.dayTotal}>{dayLog.total}ml</Text>
                </View>
              </View>
              <View style={styles.logsList}>
                {dayLog.logs.map((log) => (
                  <View key={log.id} style={styles.logItem}>
                    <View style={styles.logDot} />
                    <Text style={styles.logAmount}>{log.amount}ml</Text>
                    <Text style={styles.logTime}>
                      {formatTime(log.timestamp)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#ffffff',
    marginTop: 16,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#e0f2fe',
  },
  chartCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginLeft: 8,
  },
  chart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 200,
    marginBottom: 16,
  },
  barContainer: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  barAmount: {
    fontSize: 10,
    color: '#64748b',
    marginBottom: 4,
    height: 14,
  },
  barWrapper: {
    flex: 1,
    width: '80%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderRadius: 6,
    minHeight: 4,
  },
  barLabel: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 8,
  },
  goalIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginRight: 8,
  },
  goalText: {
    fontSize: 12,
    color: '#64748b',
  },
  logsSection: {
    marginBottom: 20,
  },
  logsTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 16,
  },
  emptyState: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 16,
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
  },
  dayCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dayDate: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
  },
  dayTotalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dayTotal: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3b82f6',
    marginLeft: 4,
  },
  logsList: {
    gap: 8,
  },
  logItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  logDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#cbd5e1',
    marginRight: 12,
  },
  logAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },
  logTime: {
    fontSize: 14,
    color: '#64748b',
  },
});
