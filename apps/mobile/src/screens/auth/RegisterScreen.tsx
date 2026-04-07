import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AppNavigator';

const API_BASE = 'http://localhost:3000/api/v1';

type RegisterScreenProp = NativeStackNavigationProp<AuthStackParamList, 'Register'>;

interface Props {
  navigation: RegisterScreenProp;
}

export default function RegisterScreen({ navigation }: Props): React.JSX.Element {
  const [form, setForm] = useState({
    email: '',
    password: '',
    displayName: '',
    username: '',
  });
  const [loading, setLoading] = useState(false);

  function updateField(key: keyof typeof form, value: string): void {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleRegister(): Promise<void> {
    if (!form.email || !form.password || !form.displayName || !form.username) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const err = (await res.json()) as { message?: string };
        throw new Error(err.message ?? 'Registration failed');
      }

      Alert.alert('Success', 'Account created!', [
        { text: 'Sign In', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (err) {
      Alert.alert('Registration Failed', err instanceof Error ? err.message : 'Please try again');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Create Account</Text>

        {([
          { key: 'displayName', placeholder: 'Display Name', textContentType: 'name' as const },
          { key: 'username', placeholder: 'Username', textContentType: 'username' as const },
          { key: 'email', placeholder: 'Email', textContentType: 'emailAddress' as const, keyboardType: 'email-address' as const },
          { key: 'password', placeholder: 'Password', textContentType: 'newPassword' as const, secureTextEntry: true },
        ] as const).map(({ key, placeholder, textContentType, keyboardType, secureTextEntry }) => (
          <TextInput
            key={key}
            style={styles.input}
            placeholder={placeholder}
            value={form[key]}
            onChangeText={(v) => updateField(key, v)}
            autoCapitalize="none"
            autoComplete={key === 'password' ? 'new-password' : 'off'}
            textContentType={textContentType}
            keyboardType={keyboardType}
            secureTextEntry={secureTextEntry}
            editable={!loading}
          />
        ))}

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleRegister}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Create account"
        >
          <Text style={styles.buttonText}>{loading ? 'Creating account…' : 'Register'}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Login')} accessibilityRole="link">
          <Text style={styles.link}>Already have an account? Sign in</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  form: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32 },
  title: { fontSize: 28, fontWeight: 'bold', marginBottom: 24, textAlign: 'center' },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  button: {
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { textAlign: 'center', color: '#2563EB', marginTop: 16, fontSize: 14 },
});
