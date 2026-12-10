import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { mobileEnv } from './env';
import { sessionStorageAdapter } from './session-storage';

export const supabase = createClient(mobileEnv.supabaseUrl, mobileEnv.supabasePublishableKey, {
  auth: {
    storage: sessionStorageAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Renova o token só com o app em primeiro plano, como recomenda o Supabase.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
