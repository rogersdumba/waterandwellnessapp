export interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  daily_goal: number;
  wake_time: string;
  sleep_time: string;
  reminder_frequency: number;
  notifications_enabled: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface WaterLog {
  id: string;
  user_id: string;
  amount: number;
  timestamp: string;
  date: string;
  created_at: string;
}

export interface WellnessTip {
  id: string;
  title: string;
  description: string;
  created_at: string;
}
