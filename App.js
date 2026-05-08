import React, { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { supabase } from './src/lib/supabase';
import RootNavigator from './src/navigation/RootNavigator';

export default function App() {
  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      handleDeepLink(url);
    });

    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink(url);
    });

    return () => sub.remove();
  }, []);

  const handleDeepLink = async (url) => {
    if (!url) return;
    try {
      const params = url
        .split('#')[1]
        ?.split('&')
        .reduce((acc, part) => {
          const [key, value] = part.split('=');
          acc[key] = decodeURIComponent(value);
          return acc;
        }, {}) || {};

      if (params.access_token) {
        await supabase.auth.setSession({
          access_token: params.access_token,
          refresh_token: params.refresh_token,
        });
      }
    } catch (e) {
      console.log('Deep link error:', e);
    }
  };

  return <RootNavigator />;
}