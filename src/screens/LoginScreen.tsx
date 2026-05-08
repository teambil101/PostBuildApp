import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
  StatusBar,
  SafeAreaView,
  Keyboard,
  Linking,
} from 'react-native';
import { useFonts } from 'expo-font';
import {
  CormorantGaramond_400Regular,
  CormorantGaramond_300Light_Italic,
} from '@expo-google-fonts/cormorant-garamond';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  const [fontsLoaded] = useFonts({
    CormorantGaramond_400Regular,
    CormorantGaramond_300Light_Italic,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const handleLogin = async () => {
    Keyboard.dismiss();
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if (error) Alert.alert('Login Failed', error.message);
  };

  const handleForgotPassword = () => {
    Linking.openURL('https://www.postbuild.ae/forgot-password');
  };

  if (!fontsLoaded) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#1A1A1A" />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.content}>

          <View style={styles.header}>
            <Text style={styles.logo}>PostBuild</Text>
            <Text style={styles.subtitle}>Sign in to your workspace</Text>
          </View>

          <View style={styles.form}>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#888888"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
              editable={!loading}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <View style={styles.passwordWrapper}>
              <TextInput
                ref={passwordRef}
                style={styles.passwordInput}
                placeholder="Password"
                placeholderTextColor="#888888"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                editable={!loading}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
              />
              <TouchableOpacity
                style={styles.eyeButton}
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              >
                <Text style={styles.eyeIcon}>{showPassword ? '◉' : '○'}</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.7}
            >
              {loading ? (
                <ActivityIndicator color="#1A1A1A" />
              ) : (
                <Text style={styles.buttonText}>Sign In</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.forgotBtn}
              onPress={handleForgotPassword}
              activeOpacity={0.7}
            >
              <Text style={styles.forgotText}>First time or forgot password? Click here</Text>
            </TouchableOpacity>

          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, backgroundColor: '#1A1A1A', justifyContent: 'center', alignItems: 'center' },
  safeArea: { flex: 1, backgroundColor: '#1A1A1A' },
  root: { flex: 1 },
  content: { flex: 1, paddingHorizontal: 24, justifyContent: 'center' },

  header: { marginBottom: 40 },
  logo: { fontFamily: 'Inter_700Bold', fontSize: 24, color: '#FFFFFF', marginBottom: 6 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 15, color: '#888888' },

  form: { gap: 14 },
  input: {
    fontFamily: 'Inter_400Regular', fontSize: 16, color: '#FFFFFF',
    backgroundColor: '#2A2A2A', paddingHorizontal: 16, paddingVertical: 15,
  },
  passwordWrapper: { position: 'relative', justifyContent: 'center' },
  passwordInput: {
    fontFamily: 'Inter_400Regular', fontSize: 16, color: '#FFFFFF',
    backgroundColor: '#2A2A2A', paddingHorizontal: 16, paddingRight: 48, paddingVertical: 15,
  },
  eyeButton: { position: 'absolute', right: 14, padding: 4 },
  eyeIcon: { fontSize: 18, color: '#888888' },

  button: { backgroundColor: '#FFFFFF', paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { fontFamily: 'Inter_600SemiBold', fontSize: 16, color: '#1A1A1A' },

  forgotBtn: { alignItems: 'center', paddingVertical: 8 },
  forgotText: { 
    fontFamily: 'Inter_400Regular', 
    fontSize: 13, 
    color: '#888888', 
    textDecorationLine: 'underline',
    textAlign: 'center',
  },
});