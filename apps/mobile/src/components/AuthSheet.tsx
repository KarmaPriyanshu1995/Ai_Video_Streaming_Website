import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch, MobileUser } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { colors, typography } from '../theme/tokens';

type AuthMode = 'login' | 'signup' | 'verify' | 'forgot' | 'reset';

interface SignupAnswer {
  signupId: string;
  resendAfterSeconds: number;
  devOtp?: string;
}

export function AuthSheet() {
  const { authPromptVisible, setAuthPromptVisible, setSession } = useAuth();
  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [otp, setOtp] = useState('');
  const [devOtpHint, setDevOtpHint] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [signupId, setSignupId] = useState('');
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  const showCodeStep = (res: SignupAnswer) => {
    setSignupId(res.signupId);
    setResendIn(res.resendAfterSeconds);
    setDevOtpHint(res.devOtp || '');
    setOtp('');
  };

  const strength =
    password.length >= 10 && /[A-Z]/.test(password) && /\d/.test(password)
      ? 'Strong'
      : password.length >= 8
        ? 'Fair'
        : 'Weak';

  const handleLogin = async (overrideEmail?: string, overridePass?: string) => {
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: MobileUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: (overrideEmail || email).trim(),
          password: overridePass || password,
        }),
      });
      await setSession(res.token, res.user);
    } catch (err) {
      Alert.alert('Sign In Failed', err instanceof Error ? err.message : 'Check credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async () => {
    if (!acceptedTerms) {
      Alert.alert('Terms Required', 'Please accept the Terms & Privacy Policy.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      showCodeStep(
        await apiFetch<SignupAnswer>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
        })
      );
      setMode('verify');
    } catch (err) {
      Alert.alert('Sign Up Failed', err instanceof Error ? err.message : 'Could not register');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: MobileUser }>('/api/auth/register/verify', {
        method: 'POST',
        body: JSON.stringify({ signupId, otp: otp.trim() }),
      });
      await setSession(res.token, res.user);
      setMode('login');
    } catch (err) {
      Alert.alert('Sign Up Failed', err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setLoading(true);
    try {
      showCodeStep(
        await apiFetch<SignupAnswer>('/api/auth/register/resend', {
          method: 'POST',
          body: JSON.stringify({ signupId }),
        })
      );
      Alert.alert('Code Sent', 'We sent a new code. The old one no longer works.');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not send a new code');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ ok: boolean; devOtp?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      if (res.devOtp) setDevOtpHint(res.devOtp);
      setMode('reset');
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Could not send code');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async () => {
    if (password !== confirmPassword) {
      Alert.alert('Mismatch', 'Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: MobileUser }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), otp: otp.trim(), newPassword: password }),
      });
      await setSession(res.token, res.user);
      Alert.alert('Password Updated', 'Your password was reset and you are signed in.');
    } catch (err) {
      Alert.alert('Reset Failed', err instanceof Error ? err.message : 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={authPromptVisible}
      animationType="slide"
      transparent
      onRequestClose={() => setAuthPromptVisible(false)}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={typography.h2}>
              {mode === 'login'
                ? 'Sign In to Continue'
                : mode === 'signup'
                  ? 'Create Free Account'
                  : mode === 'verify'
                    ? 'Check Your Email'
                    : mode === 'forgot'
                      ? 'Forgot Password'
                      : 'Create New Password'}
            </Text>
            <Pressable onPress={() => setAuthPromptVisible(false)}>
              <Ionicons name="close" size={24} color={colors.ink} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {mode === 'signup' && (
              <TextInput
                placeholder="Full Name"
                placeholderTextColor={colors.inkLight}
                value={name}
                onChangeText={setName}
                style={styles.input}
              />
            )}

            {mode === 'verify' ? (
              <Text style={styles.termsText}>
                We sent a 6-digit code to {email.trim()}. It works for 10 minutes. Check your spam
                folder too.
              </Text>
            ) : (
              <TextInput
                placeholder="Email Address"
                placeholderTextColor={colors.inkLight}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                style={styles.input}
              />
            )}

            {(mode === 'reset' || mode === 'verify') && (
              <>
                {devOtpHint ? (
                  <Text style={styles.otpHint}>Verification Code (Dev): {devOtpHint}</Text>
                ) : null}
                <TextInput
                  placeholder="6-Digit Verification Code"
                  placeholderTextColor={colors.inkLight}
                  keyboardType="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChangeText={setOtp}
                  style={styles.input}
                />
              </>
            )}

            {mode !== 'forgot' && mode !== 'verify' && (
              <View style={styles.passWrap}>
                <TextInput
                  placeholder={mode === 'reset' ? 'New Password' : 'Password'}
                  placeholderTextColor={colors.inkLight}
                  secureTextEntry={!showPass}
                  value={password}
                  onChangeText={setPassword}
                  style={styles.passInput}
                />
                <Pressable onPress={() => setShowPass((s) => !s)}>
                  <Ionicons
                    name={showPass ? 'eye-off-outline' : 'eye-outline'}
                    size={18}
                    color={colors.inkMuted}
                  />
                </Pressable>
              </View>
            )}

            {(mode === 'signup' || mode === 'reset') && (
              <>
                <TextInput
                  placeholder="Confirm Password"
                  placeholderTextColor={colors.inkLight}
                  secureTextEntry={!showPass}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  style={styles.input}
                />
                <Text style={styles.strengthText}>Password Strength: {strength}</Text>
              </>
            )}

            {mode === 'signup' && (
              <Pressable style={styles.termsRow} onPress={() => setAcceptedTerms((t) => !t)}>
                <Ionicons
                  name={acceptedTerms ? 'checkbox' : 'square-outline'}
                  size={18}
                  color={colors.petrol}
                />
                <Text style={styles.termsText}>I accept the Terms &amp; Privacy Policy</Text>
              </Pressable>
            )}

            {mode === 'login' && (
              <Pressable onPress={() => setMode('forgot')} style={styles.forgotLink}>
                <Text style={styles.linkText}>Forgot Password?</Text>
              </Pressable>
            )}

            <Pressable
              disabled={loading}
              style={styles.primaryBtn}
              onPress={() => {
                if (mode === 'login') handleLogin();
                else if (mode === 'signup') handleSignup();
                else if (mode === 'verify') handleVerify();
                else if (mode === 'forgot') handleForgot();
                else handleReset();
              }}
            >
              <Text style={styles.primaryBtnText}>
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : mode === 'verify'
                        ? 'Verify & Create Account'
                        : mode === 'forgot'
                          ? 'Send Verification Code'
                          : 'Save New Password'}
              </Text>
            </Pressable>

            {mode === 'verify' && (
              <View style={styles.switchRow}>
                <Pressable onPress={() => setMode('signup')}>
                  <Text style={styles.linkText}>Change Email</Text>
                </Pressable>
                <Pressable disabled={loading || resendIn > 0} onPress={handleResend}>
                  <Text style={resendIn > 0 ? styles.mutedLink : styles.linkText}>
                    {resendIn > 0 ? `Send again in ${resendIn}s` : 'Send Code Again'}
                  </Text>
                </Pressable>
              </View>
            )}

            <View style={styles.switchRow}>
              <Pressable onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}>
                <Text style={styles.linkText}>
                  {mode === 'login' ? 'Create Account' : 'Back to Sign In'}
                </Text>
              </Pressable>
              <Pressable onPress={() => setAuthPromptVisible(false)}>
                <Text style={styles.mutedLink}>Continue Browsing</Text>
              </Pressable>
            </View>

            {__DEV__ && (
              <View style={styles.demoRow}>
                <Pressable
                  style={styles.demoBtn}
                  onPress={() => handleLogin('viewer@storyloom.in', 'Demo@1234')}
                >
                  <Text style={styles.demoText}>Demo Viewer</Text>
                </Pressable>
                <Pressable
                  style={styles.demoBtn}
                  onPress={() => handleLogin('creator@storyloom.in', 'Demo@1234')}
                >
                  <Text style={styles.demoText}>Demo Creator</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(28,25,23,0.45)' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  input: {
    marginTop: 10,
    backgroundColor: colors.alabaster,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  passWrap: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.alabaster,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  passInput: { flex: 1, paddingVertical: 10, fontSize: 14 },
  strengthText: { marginTop: 6, fontSize: 11, fontWeight: '600', color: colors.petrol },
  otpHint: { marginTop: 8, fontSize: 12, fontWeight: '700', color: colors.terracotta },
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  termsText: { fontSize: 12, color: colors.inkMuted },
  forgotLink: { alignSelf: 'flex-end', marginTop: 10 },
  linkText: { fontSize: 13, fontWeight: '700', color: colors.petrol },
  mutedLink: { fontSize: 13, fontWeight: '600', color: colors.inkMuted },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: colors.terracotta,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  demoRow: { flexDirection: 'row', gap: 10, marginTop: 16, paddingBottom: 12 },
  demoBtn: {
    flex: 1,
    backgroundColor: colors.sand,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  demoText: { fontSize: 12, fontWeight: '700', color: colors.ink },
});
