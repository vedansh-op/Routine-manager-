import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { oneOS } from "@/ui/theme";
import { useRouter } from "expo-router";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { useAuth } from "@/auth/AuthProvider";

type Mode = "login" | "signup" | "forgot" | "recovery";
export default function AuthScreen() {
  const router = useRouter();
  const { recovery, clearRecovery } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "error" | "success"; message: string } | null>(null);
  const activeMode = recovery ? "recovery" : mode;

  async function continueWithGoogle() {
    if (!supabase || !isSupabaseConfigured || busy) return;
    setFeedback(null);
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: "oneos://auth",
          skipBrowserRedirect: true,
          queryParams: { access_type: "offline", prompt: "select_account" },
        },
      });
      if (error) throw error;
      if (!data.url) throw new Error("Supabase did not return a Google sign-in URL.");
      // The app's oneos://auth deep-link listener exchanges the returned PKCE code.
      await Linking.openURL(data.url);
    } catch (error) {
      setFeedback({ type: "error", message: error instanceof Error ? error.message : "Google sign-in is unavailable. Check the provider setup and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!supabase || !isSupabaseConfigured) return;
    const cleanEmail = email.trim().toLowerCase();
    setFeedback(null);
    if (activeMode !== "recovery" && !cleanEmail) return setFeedback({ type: "error", message: "Enter your email address." });
    // Do not trim, lowercase, or otherwise rewrite passwords. Password Manager
    // generated symbols must be submitted exactly as entered.
    if ((activeMode === "login" || activeMode === "signup" || activeMode === "recovery") && password.length < 8) {
      return setFeedback({ type: "error", message: "Password must be at least 8 characters." });
    }
    setBusy(true);
    try {
      if (activeMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo: "oneos://auth",
          },
        });
        if (error) throw error;
        if (!data.session) setFeedback({ type: "success", message: "Check your email to confirm your account, then return here to sign in." });
        else router.replace("/");
      } else if (activeMode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
        router.replace("/");
      } else if (activeMode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: "oneos://auth" });
        if (error) throw error;
        setFeedback({ type: "success", message: "Password reset link sent. Check your email." });
        setMode("login");
      } else {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        clearRecovery();
        setPassword("");
        setFeedback({ type: "success", message: "Password updated successfully." });
        router.replace("/");
      }
    } catch (error) {
      setFeedback({ type: "error", message: error instanceof Error ? error.message : "Something went wrong. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  const title = activeMode === "signup" ? "Create your account" : activeMode === "forgot" ? "Reset password" : activeMode === "recovery" ? "Choose a new password" : "Welcome back";
  const subtitle = activeMode === "signup" ? "Your personal space starts here." : activeMode === "forgot" ? "We'll email you a secure reset link." : activeMode === "recovery" ? "Make it at least 8 characters." : "Sign in to continue to ONE-OS.";

  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <View style={s.content}>
      <Text style={s.brand}>ONE-OS</Text>
      <Text style={s.eyebrow}>YOUR SPACE. YOUR RHYTHM.</Text>
      <Text style={s.title}>{title}</Text>
      <Text style={s.subtitle}>{subtitle}</Text>
      {feedback && <Text accessibilityRole="alert" style={[s.feedback, feedback.type === "error" ? s.feedbackError : s.feedbackSuccess]}>{feedback.message}</Text>}
      {!isSupabaseConfigured ? <>
        <View style={s.notice}><Text style={s.noticeTitle}>Authentication setup required</Text><Text style={s.noticeText}>Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or EXPO_PUBLIC_SUPABASE_ANON_KEY) to your local .env file, then rebuild the app. Never put a service-role key in the app.</Text></View>
      </> : <>
        {activeMode === "signup" && <TextInput value={name} onChangeText={setName} placeholder="Your name (optional)" placeholderTextColor={oneOS.colors.textMuted} style={s.input} autoCapitalize="words" />}
        {activeMode !== "recovery" && <TextInput value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor={oneOS.colors.textMuted} style={s.input} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />}
        {activeMode !== "forgot" && <View style={s.passwordRow}>
          <TextInput value={password} onChangeText={setPassword} placeholder={activeMode === "recovery" ? "New password" : "Password"} placeholderTextColor={oneOS.colors.textMuted} style={[s.input, s.passwordInput]} secureTextEntry={!showPassword} autoCapitalize="none" autoCorrect={false} autoComplete={activeMode === "signup" || activeMode === "recovery" ? "new-password" : "current-password"} />
          <Pressable onPress={() => setShowPassword(value => !value)} accessibilityRole="button" accessibilityLabel={showPassword ? "Hide password" : "Show password"} style={s.showPassword}><Text style={s.showPasswordText}>{showPassword ? "Hide" : "Show"}</Text></Pressable>
        </View>}
        <Pressable disabled={busy} onPress={submit} style={[s.primary, busy && { opacity: 0.6 }]}>{busy ? <ActivityIndicator color={oneOS.colors.background} /> : <Text style={s.primaryText}>{activeMode === "signup" ? "Create account" : activeMode === "forgot" ? "Send reset link" : activeMode === "recovery" ? "Update password" : "Sign in"}</Text>}</Pressable>
        {!recovery && (activeMode === "login" || activeMode === "signup") && <>
          <View style={s.separator}><View style={s.separatorLine} /><Text style={s.separatorText}>OR</Text><View style={s.separatorLine} /></View>
          <Pressable disabled={busy} onPress={continueWithGoogle} style={[s.googleButton, busy && { opacity: 0.6 }]}>
            {busy ? <ActivityIndicator color={oneOS.colors.text} /> : <Text style={s.googleText}>G  Continue with Google</Text>}
          </Pressable>
        </>}
        {!recovery && activeMode === "login" && <Pressable onPress={() => setMode("forgot")}><Text style={s.action}>Forgot password?</Text></Pressable>}
        {!recovery && <Pressable onPress={() => { setShowPassword(false); setMode(activeMode === "signup" ? "login" : "signup"); }}><Text style={s.action}>{activeMode === "signup" ? "Already have an account? Sign in" : "New to ONE-OS? Create account"}</Text></Pressable>}
        {!recovery && activeMode === "forgot" && <Pressable onPress={() => setMode("login")}><Text style={s.action}>Back to sign in</Text></Pressable>}
      </>}
      <Text style={s.footer}>Private by design · ONE-OS</Text>
    </View>
  </KeyboardAvoidingView>;
}
const s = StyleSheet.create({
  page:{flex:1,backgroundColor: oneOS.colors.background,justifyContent:"center"},content:{padding:26},brand:{color: oneOS.colors.text,fontSize:18,fontWeight:"800",letterSpacing:4},eyebrow:{color: oneOS.colors.accent,fontSize:10,letterSpacing:2,marginTop:10},title:{color: oneOS.colors.text,fontSize:32,fontWeight:"700",marginTop:42},subtitle:{color: oneOS.colors.textSecondary,fontSize:14,marginTop:9,marginBottom:26},input:{backgroundColor: oneOS.colors.surface,borderWidth:1,borderColor: oneOS.colors.border,borderRadius:14,padding:16,color: oneOS.colors.text,marginBottom:12,fontSize:15},passwordRow:{position:"relative",justifyContent:"center"},passwordInput:{paddingRight:72},showPassword:{position:"absolute",right:16,top:0,bottom:12,justifyContent:"center"},showPasswordText:{color: oneOS.colors.accent,fontSize:12,fontWeight:"700"},primary:{backgroundColor: oneOS.colors.accent,padding:17,borderRadius:14,alignItems:"center",marginTop:8},primaryText:{color: oneOS.colors.background,fontWeight:"800",fontSize:15},separator:{flexDirection:"row",alignItems:"center",gap:12,marginTop:20},separatorLine:{height:1,backgroundColor: oneOS.colors.border,flex:1},separatorText:{color: oneOS.colors.textMuted,fontSize:11},googleButton:{borderWidth:1,borderColor: oneOS.colors.accentSoft,padding:16,borderRadius:14,alignItems:"center",marginTop:14},googleText:{color: oneOS.colors.text,fontWeight:"700",fontSize:14},action:{color: oneOS.colors.accent,textAlign:"center",marginTop:20,fontSize:13},feedback:{fontSize:13,lineHeight:19,marginBottom:14,textAlign:"left"},feedbackError:{color: oneOS.colors.danger},feedbackSuccess:{color: oneOS.colors.mint},notice:{backgroundColor: oneOS.colors.surface,borderWidth:1,borderColor: oneOS.colors.accentSoft,borderRadius:14,padding:16,marginTop:8},noticeTitle:{color: oneOS.colors.text,fontWeight:"700",marginBottom:8},noticeText:{color: oneOS.colors.textSecondary,lineHeight:20,fontSize:13},footer:{color: oneOS.colors.textMuted,fontSize:11,textAlign:"center",marginTop:54}
});
