import React, { useState } from "react";
import {
  View, Text, TextInput, Pressable, StyleSheet, KeyboardAvoidingView,
  Platform, ScrollView, ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const topInset = Platform.OS === "web" ? 67 : insets.top;

  const handleRegister = async () => {
    if (!username.trim() || !email.trim() || !password) {
      setError("All fields are required");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    setError("");
    const result = await register(username.trim(), email.trim(), password);
    setLoading(false);
    if (!result.success) {
      setError(result.message);
    } else {
      router.replace("/(tabs)");
    }
  };

  return (
    <View style={[styles.root, { paddingTop: topInset }]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.logoWrap}>
              <Text style={styles.logoIcon}>₿</Text>
            </View>
            <Text style={styles.appName}>BharatKrypto</Text>
            <Text style={styles.tagline}>Create your free account</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>Join BharatKrypto</Text>
            <Text style={styles.subtitle}>You get ₹1,00,000 + crypto to start trading</Text>

            {!!error && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color="#EF4444" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <View style={styles.bonusBox}>
              <Ionicons name="gift-outline" size={16} color="#10B981" />
              <Text style={styles.bonusText}>Welcome Bonus: ₹1L + 0.0035 BTC + 0.15 ETH + more!</Text>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Username</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="person-outline" size={18} color="#6B7280" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g. rahul_trades"
                  placeholderTextColor="#4B5563"
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="mail-outline" size={18} color="#6B7280" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com"
                  placeholderTextColor="#4B5563"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={18} color="#6B7280" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, styles.inputFlex]}
                  placeholder="Min. 6 characters"
                  placeholderTextColor="#4B5563"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPass}
                  returnKeyType="next"
                />
                <Pressable onPress={() => setShowPass((v) => !v)} style={styles.eyeBtn}>
                  <Ionicons name={showPass ? "eye-off-outline" : "eye-outline"} size={18} color="#6B7280" />
                </Pressable>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Confirm Password</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={18} color="#6B7280" style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, styles.inputFlex]}
                  placeholder="Re-enter password"
                  placeholderTextColor="#4B5563"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showPass}
                  returnKeyType="done"
                  onSubmitEditing={handleRegister}
                />
              </View>
            </View>

            <Pressable
              style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed, loading && styles.disabled]}
              onPress={handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.primaryBtnText}>Create Account</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <Pressable onPress={() => router.replace("/(auth)/login")}>
              <Text style={styles.link}>Sign In</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0A0E1A" },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 40 },
  header: { alignItems: "center", paddingTop: 32, paddingBottom: 24 },
  logoWrap: {
    width: 64, height: 64, borderRadius: 18, backgroundColor: "#FF9933",
    alignItems: "center", justifyContent: "center", marginBottom: 10,
  },
  logoIcon: { fontSize: 32, color: "#fff", fontFamily: "Inter_700Bold" },
  appName: { fontSize: 26, fontFamily: "Inter_700Bold", color: "#fff", marginBottom: 4 },
  tagline: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#6B7280" },
  card: {
    backgroundColor: "#131929", borderRadius: 20, padding: 24,
    borderWidth: 1, borderColor: "#1F2937",
  },
  title: { fontSize: 20, fontFamily: "Inter_700Bold", color: "#fff", marginBottom: 4 },
  subtitle: { fontSize: 13, fontFamily: "Inter_400Regular", color: "#6B7280", marginBottom: 16 },
  errorBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "#EF44441A", borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: "#EF444440", marginBottom: 16,
  },
  errorText: { flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: "#EF4444" },
  bonusBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "#10B9811A", borderRadius: 10, padding: 12,
    borderWidth: 1, borderColor: "#10B98140", marginBottom: 16,
  },
  bonusText: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium", color: "#10B981" },
  inputGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium", color: "#D1D5DB", marginBottom: 6 },
  inputWrap: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: "#0A0E1A", borderRadius: 12,
    borderWidth: 1, borderColor: "#1F2937", paddingHorizontal: 14,
  },
  inputIcon: { marginRight: 8 },
  input: {
    flex: 1, height: 46, fontSize: 15, fontFamily: "Inter_400Regular",
    color: "#fff",
  },
  inputFlex: { flex: 1 },
  eyeBtn: { padding: 4 },
  primaryBtn: {
    height: 52, borderRadius: 14, backgroundColor: "#FF9933",
    alignItems: "center", justifyContent: "center", marginTop: 8,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.6 },
  primaryBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#fff" },
  footer: {
    flexDirection: "row", justifyContent: "center", alignItems: "center",
    gap: 6, paddingTop: 24,
  },
  footerText: { fontSize: 14, fontFamily: "Inter_400Regular", color: "#6B7280" },
  link: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#FF9933" },
});
