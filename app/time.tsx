import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { oneOS } from "@/ui/theme";
import { useRouter } from "expo-router";
import {
  DEFAULT_PARTNER_TIME_ZONE,
  formatInTimeZone,
  getDeviceTimeZone,
  getTimeZoneOffsetLabel,
} from "@/lib/time";

function ClockCard({ label, zone, now, note }: { label: string; zone: string; now: Date; note: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardLabel}>{label}</Text>
      <Text style={styles.clock}>{formatInTimeZone(now, zone, { hour: "2-digit", minute: "2-digit", hour12: true })}</Text>
      <Text style={styles.day}>{formatInTimeZone(now, zone, { weekday: "long", day: "numeric", month: "long" })}</Text>
      <Text style={styles.zone}>{zone} · {getTimeZoneOffsetLabel(now, zone)}</Text>
      <Text style={styles.note}>{note}</Text>
    </View>
  );
}

export default function OurTimeScreen() {
  const router = useRouter();
  const [now, setNow] = useState(() => new Date());
  const [myZone, setMyZone] = useState(() => getDeviceTimeZone());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
      setMyZone(getDeviceTimeZone());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const partnerZone = DEFAULT_PARTNER_TIME_ZONE;
  const sameDay = formatInTimeZone(now, myZone, { year: "numeric", month: "2-digit", day: "2-digit" }) ===
    formatInTimeZone(now, partnerZone, { year: "numeric", month: "2-digit", day: "2-digit" });

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.body}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>←  Back</Text></Pressable>
      <Text style={styles.eyebrow}>ONE-OS · SHARED TIME</Text>
      <Text style={styles.title}>Our time.</Text>
      <Text style={styles.subtitle}>One moment, shown in both local time zones. Portugal's daylight-saving changes are handled automatically.</Text>
      <ClockCard label="YOUR LOCAL TIME" zone={myZone} now={now} note="Detected from this phone" />
      <ClockCard label="PARTNER · PORTUGAL" zone={partnerZone} now={now} note="Europe/Lisbon · mainland Portugal" />
      <View style={styles.info}>
        <Text style={styles.infoTitle}>{sameDay ? "You're on the same calendar day" : "You're on different calendar days"}</Text>
        <Text style={styles.infoText}>ONE-OS stores moments as UTC timestamps and converts them for each person. Activity dates and reminders must be interpreted in the timezone chosen for that activity, not by guessing an offset.</Text>
      </View>
      <Text style={styles.footer}>Both clocks refresh automatically while this screen is open.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: oneOS.colors.background },
  body: { padding: 24, paddingTop: 58, paddingBottom: 48 },
  back: { color: oneOS.colors.accent, fontSize: 14, marginBottom: 34 },
  eyebrow: { color: oneOS.colors.accent, fontSize: 10, letterSpacing: 2, fontWeight: "700" },
  title: { color: oneOS.colors.text, fontSize: 40, fontWeight: "700", marginTop: 14 },
  subtitle: { color: oneOS.colors.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 10, marginBottom: 26 },
  card: { backgroundColor: oneOS.colors.surface, borderColor: oneOS.colors.border, borderWidth: 1, borderRadius: 18, padding: 20, marginBottom: 14 },
  cardLabel: { color: oneOS.colors.textSecondary, fontSize: 10, letterSpacing: 1.4, fontWeight: "700" },
  clock: { color: oneOS.colors.text, fontSize: 42, fontWeight: "700", marginTop: 12, fontVariant: ["tabular-nums"] },
  day: { color: oneOS.colors.accent, fontSize: 15, marginTop: 3 },
  zone: { color: oneOS.colors.accent, fontSize: 12, marginTop: 10 },
  note: { color: oneOS.colors.textMuted, fontSize: 11, marginTop: 7 },
  info: { backgroundColor: oneOS.colors.accentSoft, borderRadius: 16, padding: 17, marginTop: 8 },
  infoTitle: { color: oneOS.colors.accent, fontSize: 15, fontWeight: "700" },
  infoText: { color: oneOS.colors.textSecondary, fontSize: 12, lineHeight: 19, marginTop: 8 },
  footer: { color: oneOS.colors.textMuted, fontSize: 11, textAlign: "center", marginTop: 22 },
});
