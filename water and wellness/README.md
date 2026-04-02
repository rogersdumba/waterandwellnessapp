# Water & Wellness Reminder App

A comprehensive mobile app for tracking daily water intake and receiving scheduled hydration reminders.

## Features

### Authentication
- Email sign up and login
- Password reset functionality
- Secure session management with Supabase Auth

### Onboarding
- Set daily water goal
- Configure wake and sleep times
- Enable push notifications

### Home Screen
- Circular progress indicator showing daily intake vs goal
- Quick add buttons for common water amounts (250ml, 500ml, 750ml, 1000ml)
- Next reminder time display
- Daily wellness tips

### History Screen
- Weekly summary chart showing past 7 days
- Visual goal achievement indicators
- Detailed daily logs with timestamps
- Pull to refresh

### Reminders Screen
- Configure reminder frequency (every 1, 2, or 3 hours)
- Set active hours (wake and sleep times)
- Toggle notifications on/off
- Automatic notification scheduling

### Profile Screen
- Edit daily water goal
- Adjust wake and sleep times
- View account information
- Logout functionality

## Technology Stack

- **Framework**: Expo (React Native)
- **Navigation**: Expo Router
- **Authentication**: Supabase Auth
- **Database**: Supabase (PostgreSQL)
- **Notifications**: expo-notifications
- **Icons**: lucide-react-native
- **Storage**: expo-secure-store

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- Expo CLI
- Supabase account

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Supabase

1. Create a Supabase project at https://supabase.com
2. The database schema is already set up via migrations
3. Copy your Supabase URL and anon key

### 3. Update Environment Variables

Edit the `.env` file with your Supabase credentials:

```env
EXPO_PUBLIC_SUPABASE_URL=your_supabase_project_url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 4. Run the App

For web:
```bash
npm run dev
```

For iOS:
```bash
npm run dev
# Press 'i' for iOS simulator
```

For Android:
```bash
npm run dev
# Press 'a' for Android emulator
```

## Database Schema

### user_profiles
- Stores user preferences and settings
- Links to Supabase Auth users
- Fields: daily_goal, wake_time, sleep_time, reminder_frequency, notifications_enabled

### water_logs
- Tracks individual water intake entries
- Fields: user_id, amount, timestamp, date

### wellness_tips
- Pre-populated wellness tips
- Fields: title, description

## Security

- Row Level Security (RLS) enabled on all tables
- Users can only access their own data
- Authentication required for all data operations
- Secure password requirements (minimum 6 characters)

## App Structure

```
app/
├── (tabs)/           # Tab navigation screens
│   ├── index.tsx     # Home screen
│   ├── history.tsx   # History screen
│   ├── reminders.tsx # Reminders screen
│   └── profile.tsx   # Profile screen
├── login.tsx         # Login screen
├── signup.tsx        # Sign up screen
├── reset-password.tsx # Password reset
├── onboarding.tsx    # Onboarding flow
└── splash.tsx        # Splash screen

components/
├── AuthInput.tsx     # Reusable auth input component
└── Button.tsx        # Reusable button component

contexts/
└── AuthContext.tsx   # Authentication context

lib/
└── supabase.ts       # Supabase client configuration

types/
├── database.ts       # Database type definitions
└── env.d.ts          # Environment variable types
```

## Key Features Implementation

### Water Logging
- Instant UI updates when logging water
- Automatic daily intake calculation
- Persistent storage in Supabase

### Notifications
- Scheduled based on wake/sleep times and frequency
- Calendar-based repeating notifications
- Permission handling for iOS and Android

### Progress Tracking
- Real-time progress calculation
- Visual circular progress indicator
- Goal achievement tracking

### Data Visualization
- Weekly bar chart showing 7-day history
- Color-coded goal achievement
- Daily log breakdown with timestamps

## Notes

- Notifications are not available on web platform
- Mobile download required for full notification functionality
- All times are stored in 24-hour format
- Dates use ISO 8601 format (YYYY-MM-DD)

## Support

For issues or questions, please refer to the documentation or contact support.
