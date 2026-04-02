-- Add OneSignal Player ID column to user_profiles table
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS onesignal_player_id TEXT;
