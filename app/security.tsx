import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { oneOS } from "@/ui/theme";
import { useRouter } from "expo-router";
import { supabase } from "@/lib/supabase";

type TotpFactor = { id: string; friendly_name?: string | null; status?: string; factor_type?: string };

export default function SecurityScreen() {
  const router = useRouter();
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [unverifiedFactors, setUnverifiedFactors] = useState<TotpFactor[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState("");
  const [pendingFactor, setPendingFactor] = useState<TotpFactor | null>(null);
  const [code, setCode] = useState("");

  const refresh = useCallback(async () => {
    if (!supabase) { setLoading(false); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      const allTotp = (data.totp ?? []) as TotpFactor[];
      setFactors(allTotp.filter(f => f.status === "verified"));
      setUnverifiedFactors(allTotp.filter(f => f.status === "unverified"));
    } catch (error) {
      Alert.alert("Couldn't load authenticators", error instanceof Error ? error.message : "Please try again.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function addBackup() {
    if (!supabase) return;
    if (factors.length !== 1) {
      Alert.alert("Not available", "ONE-OS currently supports one primary and one backup authenticator. Add a backup only after your primary is verified.");
      return;
    }
    if (unverifiedFactors.length > 0) {
      Alert.alert("Finish existing setup first", "An unfinished authenticator enrollment already exists. Do not create another factor. Use the authenticator setup key you saved earlier, or contact support if you no longer have it.");
      return;
    }
    setBusy(true);
    try {
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (assurance.currentLevel !== "aal2") throw new Error("A verified AAL2 session is required to add an authenticator.");
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "ONE-OS backup authenticator" });
      if (error) throw error;
      setPendingFactor({ id: data.id, friendly_name: "ONE-OS backup authenticator", status: "unverified", factor_type: "totp" });
      setSecret(data.totp.secret);
      setCode("");
    } catch (error) {
      Alert.alert("Couldn't add backup", error instanceof Error ? error.message : "Please try again.");
    } finally { setBusy(false); }
  }

  async function verifyBackup() {
    if (!supabase || !pendingFactor || !/^\d{6}$/.test(code.trim())) {
      Alert.alert("Enter your code", "Enter the six-digit code from the new backup authenticator.");
      return;
    }
    setBusy(true);
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: pendingFactor.id });
      if (challengeError) throw challengeError;
      const { error } = await supabase.auth.mfa.verify({ factorId: pendingFactor.id, challengeId: challenge.id, code: code.trim() });
      if (error) throw error;
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (assurance.currentLevel !== "aal2") throw new Error("The session did not reach AAL2. Please retry with a fresh code.");
      setSecret("");
      setCode("");
      setPendingFactor(null);
      await refresh();
      Alert.alert("Backup authenticator added", "Keep this authenticator separate from your primary one. It can help you regain MFA access, but it does not restore encrypted files if a device key is lost.");
    } catch (error) {
      Alert.alert("Verification failed", error instanceof Error ? error.message : "Check the code and try again.");
    } finally { setBusy(false); }
  }

  function removeBackup(factor: TotpFactor) {
    if (!supabase) return;
    if (factors.length <= 1) {
      Alert.alert("Primary authenticator required", "ONE-OS will not remove your last verified authenticator.");
      return;
    }
    Alert.alert("Remove backup authenticator?", "Only remove it if your primary authenticator is working and available.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => { void (async () => {
        setBusy(true);
        try {
          const { data: assurance, error: assuranceError } = await supabase!.auth.mfa.getAuthenticatorAssuranceLevel();
          if (assuranceError) throw assuranceError;
          if (assurance.currentLevel !== "aal2") throw new Error("A verified AAL2 session is required to remove an authenticator.");
          const { data: latest, error: listError } = await supabase!.auth.mfa.listFactors();
          if (listError) throw listError;
          const verifiedNow = (latest.totp ?? []).filter(item => item.status === "verified");
          if (verifiedNow.length <= 1) throw new Error("The last verified authenticator cannot be removed.");
          const target = verifiedNow.find(item => item.id === factor.id);
          if (!target || target.friendly_name !== "ONE-OS backup authenticator") throw new Error("Only the designated backup authenticator can be removed here.");
          const { error } = await supabase!.auth.mfa.unenroll({ factorId: factor.id });
          if (error) throw error;
          await refresh();
        } catch (error) {
          Alert.alert("Couldn't remove authenticator", error instanceof Error ? error.message : "Please try again.");
        } finally { setBusy(false); }
      })(); } },
    ]);
  }

  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.brand}>ONE-OS</Text>
    <Text style={s.eyebrow}>SECURITY SETTINGS</Text>
    <Text style={s.title}>Authenticators</Text>
    <Text style={s.subtitle}>Keep a second authenticator in a separate, secure place. This protects account access if your primary authenticator becomes unavailable. It does not recover your encrypted photo keys.</Text>
    {loading ? <ActivityIndicator color={oneOS.colors.accent} /> : <>
      <View style={s.card}>
        <Text style={s.label}>VERIFIED TOTP FACTORS</Text>
        {factors.map(factor => {
          const isBackup = factor.friendly_name === "ONE-OS backup authenticator";
          return <View key={factor.id} style={s.factor}>
            <Text style={s.factorName}>{factor.friendly_name || "ONE-OS authenticator"}</Text>
            <Text style={s.body}>{isBackup ? "Backup authenticator" : "Primary authenticator"}</Text>
            {isBackup && factors.length > 1 ? <Pressable disabled={busy} onPress={() => removeBackup(factor)}><Text style={s.remove}>Remove backup authenticator</Text></Pressable> : null}
          </View>;
        })}
        {factors.length === 0 ? <Text style={s.body}>No verified authenticator was found. Complete the sign-in MFA setup first.</Text> : null}
      </View>
      {pendingFactor ? <View style={s.card}>
        <Text style={s.label}>BACKUP SETUP KEY — SHOWN ONCE</Text>
        <Text selectable style={s.secret}>{secret}</Text>
        <Text style={s.body}>Add this as a separate account in your authenticator app. Store it somewhere separate from your primary authenticator. Then enter its current six-digit code.</Text>
        <TextInput value={code} onChangeText={v => setCode(v.replace(/\D/g, "").slice(0, 6))} placeholder="6-digit code" placeholderTextColor={oneOS.colors.textMuted} keyboardType="number-pad" maxLength={6} style={s.input}/>
        <Pressable disabled={busy || code.length !== 6} onPress={() => void verifyBackup()} style={s.primary}><Text style={s.primaryText}>{busy ? "Verifying…" : "Verify backup authenticator"}</Text></Pressable>
        <Pressable disabled={busy} onPress={() => { setSecret(""); setPendingFactor(null); setCode(""); void refresh(); }}><Text style={s.cancel}>Cancel setup</Text></Pressable>
      </View> : factors.length === 1 ? <Pressable disabled={busy} onPress={() => void addBackup()} style={s.primary}><Text style={s.primaryText}>{busy ? "Please wait…" : "Add backup authenticator"}</Text></Pressable> : null}
    </>}
    <Pressable onPress={() => void refresh()}><Text style={s.cancel}>Refresh factors</Text></Pressable>
    <Pressable onPress={() => router.back()}><Text style={s.cancel}>Back</Text></Pressable>
  </ScrollView>;
}

const s = StyleSheet.create({
  page:{flexGrow:1,justifyContent:"center",backgroundColor: oneOS.colors.background,padding:24},
  brand:{color: oneOS.colors.text,fontSize:18,fontWeight:"800",letterSpacing:4},
  eyebrow:{color: oneOS.colors.accent,fontSize:10,letterSpacing:2,marginTop:12},
  title:{color: oneOS.colors.text,fontSize:30,fontWeight:"700",marginTop:28},
  subtitle:{color: oneOS.colors.textSecondary,fontSize:14,lineHeight:21,marginTop:10,marginBottom:18},
  card:{backgroundColor: oneOS.colors.surface,borderColor: oneOS.colors.border,borderWidth:1,borderRadius:16,padding:16,marginBottom:14},
  label:{color: oneOS.colors.textSecondary,fontSize:10,letterSpacing:1},
  factor:{borderTopWidth:1,borderTopColor: oneOS.colors.border,paddingTop:12,marginTop:12},
  factorName:{color: oneOS.colors.text,fontSize:14,fontWeight:"700"},
  body:{color: oneOS.colors.textSecondary,fontSize:13,lineHeight:21,marginTop:8},
  secret:{color: oneOS.colors.accent,fontSize:17,fontWeight:"700",letterSpacing:1,marginVertical:12},
  input:{backgroundColor: oneOS.colors.background,borderWidth:1,borderColor: oneOS.colors.accentSoft,borderRadius:14,padding:16,color: oneOS.colors.text,fontSize:18,letterSpacing:5,textAlign:"center",marginTop:12,marginBottom:12},
  primary:{backgroundColor: oneOS.colors.accent,padding:16,borderRadius:14,alignItems:"center",marginBottom:8},
  primaryText:{color: oneOS.colors.background,fontWeight:"800"},
  remove:{color: oneOS.colors.danger,fontSize:12,fontWeight:"700",marginTop:12},
  cancel:{color: oneOS.colors.accent,textAlign:"center",marginTop:18,fontSize:13},
});
