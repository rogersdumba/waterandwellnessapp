/*
  # Water and Wellness App Database Schema

  ## Overview
  This migration creates the complete database schema for the Water and Wellness Reminder App,
  including user profiles, water intake logs, and wellness tips.

  ## Tables Created

  ### 1. user_profiles
  Stores user-specific settings and preferences:
  - `id` (uuid, primary key) - References auth.users
  - `email` (text) - User's email address
  - `daily_goal` (integer) - Daily water intake goal in milliliters (default: 2000ml)
  - `wake_time` (time) - User's wake up time (default: 07:00)
  - `sleep_time` (time) - User's sleep time (default: 22:00)
  - `reminder_frequency` (integer) - Hours between reminders (default: 2)
  - `notifications_enabled` (boolean) - Whether notifications are active (default: true)
  - `onboarding_completed` (boolean) - Whether user completed onboarding (default: false)
  - `created_at` (timestamptz) - Account creation timestamp
  - `updated_at` (timestamptz) - Last profile update timestamp

  ### 2. water_logs
  Tracks individual water intake entries:
  - `id` (uuid, primary key) - Unique log identifier
  - `user_id` (uuid, foreign key) - References user_profiles.id
  - `amount` (integer) - Water amount in milliliters
  - `timestamp` (timestamptz) - When water was logged
  - `date` (date) - Date of the log (for easy querying)
  - `created_at` (timestamptz) - Record creation timestamp

  ### 3. wellness_tips
  Contains daily wellness tips to motivate users:
  - `id` (uuid, primary key) - Unique tip identifier
  - `title` (text) - Tip title
  - `description` (text) - Detailed tip description
  - `created_at` (timestamptz) - Record creation timestamp

  ## Security
  - Row Level Security (RLS) is enabled on all tables
  - Users can only access their own profile and water logs
  - Wellness tips are publicly readable but not writable
  - All policies verify authentication status

  ## Indexes
  - Index on water_logs(user_id, date) for efficient daily queries
  - Index on water_logs(user_id, timestamp) for history queries

  ## Initial Data
  - Pre-populated wellness tips for immediate use
*/

-- Create user_profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  daily_goal integer DEFAULT 2000 NOT NULL,
  wake_time time DEFAULT '07:00:00' NOT NULL,
  sleep_time time DEFAULT '22:00:00' NOT NULL,
  reminder_frequency integer DEFAULT 2 NOT NULL,
  notifications_enabled boolean DEFAULT true NOT NULL,
  onboarding_completed boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create water_logs table
CREATE TABLE IF NOT EXISTS water_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES user_profiles(id) ON DELETE CASCADE NOT NULL,
  amount integer NOT NULL,
  timestamp timestamptz DEFAULT now() NOT NULL,
  date date DEFAULT CURRENT_DATE NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Create wellness_tips table
CREATE TABLE IF NOT EXISTS wellness_tips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS water_logs_user_date_idx ON water_logs(user_id, date);
CREATE INDEX IF NOT EXISTS water_logs_user_timestamp_idx ON water_logs(user_id, timestamp);

-- Enable Row Level Security
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE water_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE wellness_tips ENABLE ROW LEVEL SECURITY;

-- RLS Policies for user_profiles
CREATE POLICY "Users can view own profile"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- RLS Policies for water_logs
CREATE POLICY "Users can view own water logs"
  ON water_logs FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own water logs"
  ON water_logs FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own water logs"
  ON water_logs FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own water logs"
  ON water_logs FOR DELETE
  TO authenticated
  USING (user_id = auth.uid());

-- RLS Policies for wellness_tips (public read access)
CREATE POLICY "Anyone can view wellness tips"
  ON wellness_tips FOR SELECT
  TO authenticated
  USING (true);

-- Insert initial wellness tips
INSERT INTO wellness_tips (title, description) VALUES
  ('Start Your Day Hydrated', 'Drinking a glass of water first thing in the morning helps kickstart your metabolism and flush out toxins.'),
  ('Listen to Your Body', 'Thirst is a late indicator of dehydration. Drink water regularly throughout the day, even before you feel thirsty.'),
  ('Water Before Meals', 'Drinking water 30 minutes before meals aids digestion and can help with portion control.'),
  ('Set Visual Reminders', 'Keep a water bottle visible on your desk or carry it with you as a constant reminder to stay hydrated.'),
  ('Hydrate During Exercise', 'Drink water before, during, and after physical activity to maintain optimal performance and recovery.'),
  ('Track Your Progress', 'Monitoring your daily water intake helps build healthy habits and keeps you accountable.'),
  ('Flavor Your Water', 'Add natural flavors like lemon, cucumber, or mint to make water more appealing if plain water feels boring.'),
  ('Temperature Matters', 'Room temperature water is absorbed more quickly than ice-cold water, making it ideal for rehydration.'),
  ('Consistent Hydration', 'Spread your water intake evenly throughout the day rather than drinking large amounts at once.'),
  ('Sleep and Hydration', 'Proper hydration improves sleep quality. Have water available but avoid excessive drinking right before bed.'),
  ('Skin Health', 'Adequate hydration helps maintain skin elasticity and can reduce the appearance of fine lines and wrinkles.'),
  ('Energy Boost', 'Dehydration can cause fatigue. Staying hydrated helps maintain energy levels throughout the day.'),
  ('Headache Prevention', 'Many headaches are caused by dehydration. Regular water intake can help prevent tension headaches.'),
  ('Digestive Health', 'Water helps break down food and promotes regular bowel movements, preventing constipation.'),
  ('Weight Management', 'Drinking water can boost metabolism and help control appetite, supporting healthy weight management.')
ON CONFLICT DO NOTHING;

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update updated_at on user_profiles
CREATE TRIGGER update_user_profiles_updated_at
  BEFORE UPDATE ON user_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();