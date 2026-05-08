// src/lib/supabase.js

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,         // persist session to device storage
    autoRefreshToken: true,        // auto-renew token before it expires
    persistSession: true,          // keep user logged in between app opens
    detectSessionInUrl: false,     // IMPORTANT: disable for React Native (no URLs)
  },
});