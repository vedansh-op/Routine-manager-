import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View, Pressable, useWindowDimensions } from "react-native";
import { useAppStore, todayKey } from "@/store/AppStore";
import { oneOS } from "@/ui/theme";

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function ProgressTrack({ progress, tint = oneOS.colors.accent }: { progress: number; tint?: string }) {
  return <View style={s.track}><View style={[s.trackFill, { width: `${Math.max(0, Math.min(100, progress))}%`, backgroundColor: tint }]} /></View>;
}

function MetricCard({ label, value, detail, tint }: { label: string; value: string; detail: string; tint: string }) {
  return <View style={s.metricCard}><View style={[s.metricDot, { backgroundColor: tint }]} /><Text style={s.metricLabel}>{label}</Text><Text style={s.metricValue}>{value}</Text><Text style={s.metricDetail}>{detail}</Text></View>;
}

function QuickAction({ href, label, symbol, accent = false }: { href: "/tasks" | "/focus" | "/habits" | "/calendar"; label: string; symbol: string; accent?: boolean }) {
  return <Link href={href} asChild><Pressable accessibilityRole="button" style={({ pressed }) => [s.quickAction, accent && s.quickActionAccent, pressed && s.pressed]}><Text style={[s.quickSymbol, accent && s.quickSymbolAccent]}>{symbol}</Text><Text style={[s.quickLabel, accent && s.quickLabelAccent]}>{label}</Text></Pressable></Link>;
}

function ModuleRow({ href, title, subtitle, symbol, tag }: { href: "/tasks" | "/habits" | "/routines" | "/focus" | "/insights" | "/notifications" | "/shared" | "/time" | "/calendar" | "/snaps" | "/account"; title: string; subtitle: string; symbol: string; tag?: string }) {
  return <Link href={href} asChild><Pressable accessibilityRole="button" style={({ pressed }) => [s.moduleRow, pressed && s.pressed]}><View style={s.moduleIcon}><Text style={s.moduleSymbol}>{symbol}</Text></View><View style={s.moduleCopy}><Text style={s.moduleTitle}>{title}</Text><Text style={s.moduleSubtitle}>{subtitle}</Text></View>{tag ? <Text style={s.moduleTag}>{tag}</Text> : null}<Text style={s.chevron}>›</Text></Pressable></Link>;
}

export default function Home() {
  const { tasks, habits, completions, ready, storageError, routines } = useAppStore();
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(clock);
  }, []);
  const today = todayKey();
  const completedTasks = tasks.filter(task => task.completed).length;
  const pendingTasks = tasks.length - completedTasks;
  const completedHabits = habits.filter(habit => completions.includes(habit.id + ":" + today)).length;
  const taskProgress = tasks.length ? (completedTasks / tasks.length) * 100 : 0;
  const habitProgress = habits.length ? (completedHabits / habits.length) * 100 : 0;
  const compact = width < 370;
  const dateLabel = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  const dailyProgress = tasks.length && habits.length ? (taskProgress + habitProgress) / 2 : tasks.length ? taskProgress : habits.length ? habitProgress : 0;

  return <ScrollView style={s.page} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
    <View style={s.ambientOne} pointerEvents="none" /><View style={s.ambientTwo} pointerEvents="none" />
    <View style={s.topBar}>
      <View><Text style={s.wordmark}>ONE<Text style={s.wordmarkAccent}>—</Text>OS</Text><Text style={s.topCaption}>YOUR PERSONAL SPACE</Text></View>
      <Link href="/account" asChild><Pressable accessibilityLabel="Open account and security" style={({ pressed }) => [s.avatar, pressed && s.pressed]}><Text style={s.avatarText}>V</Text></Pressable></Link>
    </View>

    <View style={s.hero}>
      <Text style={s.eyebrow}>{dateLabel.toUpperCase()}</Text>
      <Text style={[s.greeting, compact && s.greetingCompact]}>{greetingForHour(now.getHours())}.</Text>
      <Text style={s.heroSub}>Make today count, one thing at a time.</Text>
      <View style={s.heroRule}><View style={s.heroRuleFill} /></View>
    </View>

    {storageError ? <View style={s.warning}><Text style={s.warningTitle}>Your private data is protected</Text><Text style={s.warningText}>ONE-OS paused local changes because your encrypted data could not be unlocked. Your existing data has not been overwritten.</Text></View> : null}

    <View style={s.sectionHeading}><Text style={s.sectionTitle}>Today at a glance</Text><Text style={s.sectionMeta}>{ready ? "LIVE OVERVIEW" : "LOADING YOUR SPACE"}</Text></View>
    <View style={[s.metrics, compact && s.metricsCompact]}>
      <MetricCard label="TASKS COMPLETED" value={ready ? `${completedTasks}/${tasks.length}` : "—"} detail={pendingTasks === 0 && tasks.length > 0 ? "All caught up" : `${pendingTasks} left to go`} tint={oneOS.colors.accent} />
      <MetricCard label="HABITS CHECKED" value={ready ? `${completedHabits}/${habits.length}` : "—"} detail={habits.length ? "Build the streak" : "Add your first habit"} tint={oneOS.colors.mint} />
    </View>

    <View style={s.progressPanel}>
      <View style={s.progressTop}><View><Text style={s.progressTitle}>Your daily rhythm</Text><Text style={s.progressSub}>A little progress is still progress.</Text></View><Text style={s.progressPercent}>{ready ? Math.round(dailyProgress) + "%" : "—"}</Text></View>
      <View style={s.progressLine}><Text style={s.progressLabel}>TASKS</Text><ProgressTrack progress={taskProgress} /><Text style={s.progressCount}>{ready ? `${completedTasks}/${tasks.length}` : "—"}</Text></View>
      <View style={s.progressLine}><Text style={s.progressLabel}>HABITS</Text><ProgressTrack progress={habitProgress} tint={oneOS.colors.mint} /><Text style={s.progressCount}>{ready ? `${completedHabits}/${habits.length}` : "—"}</Text></View>
    </View>

    <View style={s.sectionHeading}><Text style={s.sectionTitle}>Jump back in</Text><Text style={s.sectionMeta}>QUICK ACTIONS</Text></View>
    <View style={s.quickGrid}>
      <QuickAction href="/tasks" label="Add a task" symbol="＋" accent /><QuickAction href="/focus" label="Start focus" symbol="◷" /><QuickAction href="/habits" label="Check habits" symbol="✳" /><QuickAction href="/calendar" label="Open calendar" symbol="▦" />
    </View>

    <View style={s.sectionHeading}><Text style={s.sectionTitle}>Your workspace</Text><Text style={s.sectionMeta}>{routines.length} ROUTINES</Text></View>
    <View style={s.modulePanel}>
      <ModuleRow href="/tasks" title="Tasks" subtitle="Plan what matters next" symbol="✓" /><View style={s.separator} />
      <ModuleRow href="/habits" title="Habits" subtitle="Small actions, repeated" symbol="✳" /><View style={s.separator} />
      <ModuleRow href="/routines" title="Routines" subtitle="Make your day flow" symbol="↗" /><View style={s.separator} />
      <ModuleRow href="/focus" title="Focus" subtitle="Give one thing your attention" symbol="◷" tag="DEEP WORK" /><View style={s.separator} />
      <ModuleRow href="/insights" title="Insights" subtitle="See how far you've come" symbol="⌁" /><View style={s.separator} />
      <ModuleRow href="/notifications" title="Reminders" subtitle="Stay ahead of your day" symbol="◉" />
    </View>

    <View style={s.sectionHeading}><Text style={s.sectionTitle}>Together & personal</Text><Text style={s.sectionMeta}>YOUR PRIVATE SPACE</Text></View>
    <View style={s.modulePanel}>
      <ModuleRow href="/shared" title="Shared space" subtitle="A space for the two of you" symbol="♡" /><View style={s.separator} />
      <ModuleRow href="/time" title="Our time" subtitle="Across time zones" symbol="◷" /><View style={s.separator} />
      <ModuleRow href="/calendar" title="Shared calendar" subtitle="Moments worth remembering" symbol="▦" /><View style={s.separator} />
      <ModuleRow href="/snaps" title="Private memories" subtitle="Encrypted photo moments" symbol="▧" />
    </View>

    <View style={s.footer}><Text style={s.footerWordmark}>ONE—OS</Text><Text style={s.footerCaption}>YOUR SPACE. YOUR RHYTHM.</Text><Text style={s.footerNote}>Private by design · Built around you</Text></View>
  </ScrollView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: oneOS.colors.background },
  content: { paddingHorizontal: 22, paddingTop: 58, paddingBottom: 48, overflow: "hidden" },
  ambientOne: { position: "absolute", width: 300, height: 300, borderRadius: 150, backgroundColor: "rgba(127,103,211,0.10)", top: 20, right: -170 },
  ambientTwo: { position: "absolute", width: 240, height: 240, borderRadius: 120, backgroundColor: "rgba(74,163,145,0.07)", top: 480, left: -170 },
  topBar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  wordmark: { color: oneOS.colors.text, fontSize: 17, fontWeight: "900", letterSpacing: 3 },
  wordmarkAccent: { color: oneOS.colors.accent },
  topCaption: { color: oneOS.colors.textMuted, fontSize: 8, fontWeight: "700", letterSpacing: 2, marginTop: 5 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: oneOS.colors.borderStrong, backgroundColor: "rgba(185,167,255,0.13)" },
  avatarText: { color: oneOS.colors.accent, fontSize: 15, fontWeight: "800" },
  hero: { marginTop: 54, marginBottom: 32 },
  eyebrow: { color: oneOS.colors.textMuted, fontSize: 9, fontWeight: "800", letterSpacing: 2 },
  greeting: { color: oneOS.colors.text, fontSize: 48, lineHeight: 56, fontWeight: "700", letterSpacing: -2, marginTop: 12 },
  greetingCompact: { fontSize: 42 },
  heroSub: { color: oneOS.colors.textSecondary, fontSize: 14, marginTop: 8 },
  heroRule: { height: 2, backgroundColor: "rgba(185,167,255,0.12)", marginTop: 25, width: "100%", overflow: "hidden", borderRadius: 2 },
  heroRuleFill: { width: "34%", height: 2, backgroundColor: oneOS.colors.accent, borderRadius: 2 },
  warning: { backgroundColor: oneOS.colors.dangerSoft, borderColor: "rgba(255,176,176,0.25)", borderWidth: 1, borderRadius: oneOS.radius.md, padding: 16, marginBottom: 24 },
  warningTitle: { color: oneOS.colors.danger, fontWeight: "800", fontSize: 13, marginBottom: 6 },
  warningText: { color: "#E6BFC5", fontSize: 12, lineHeight: 18 },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 30, marginBottom: 14 },
  sectionTitle: { color: oneOS.colors.text, fontSize: 18, fontWeight: "700", letterSpacing: -0.4 },
  sectionMeta: { color: oneOS.colors.textMuted, fontSize: 8, fontWeight: "800", letterSpacing: 1.3 },
  metrics: { flexDirection: "row", gap: 12 },
  metricsCompact: { gap: 8 },
  metricCard: { flex: 1, minHeight: 132, backgroundColor: oneOS.colors.surface, borderColor: oneOS.colors.border, borderWidth: 1, borderRadius: oneOS.radius.lg, padding: 16 },
  metricDot: { width: 6, height: 6, borderRadius: 3, marginBottom: 13 },
  metricLabel: { color: oneOS.colors.textMuted, fontSize: 8, fontWeight: "800", letterSpacing: 1.1 },
  metricValue: { color: oneOS.colors.text, fontSize: 29, fontWeight: "700", letterSpacing: -1, marginTop: 8 },
  metricDetail: { color: oneOS.colors.textSecondary, fontSize: 10, marginTop: 4 },
  progressPanel: { backgroundColor: oneOS.colors.surface, borderColor: oneOS.colors.border, borderWidth: 1, borderRadius: oneOS.radius.lg, padding: 18, marginTop: 12 },
  progressTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 22 },
  progressTitle: { color: oneOS.colors.text, fontSize: 14, fontWeight: "700" },
  progressSub: { color: oneOS.colors.textMuted, fontSize: 10, marginTop: 5 },
  progressPercent: { color: oneOS.colors.accent, fontSize: 25, fontWeight: "700" },
  progressLine: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  progressLabel: { color: oneOS.colors.textMuted, fontSize: 8, width: 42, fontWeight: "800", letterSpacing: 1 },
  track: { flex: 1, height: 5, borderRadius: 5, backgroundColor: "rgba(255,255,255,0.08)", overflow: "hidden" },
  trackFill: { height: 5, borderRadius: 5 },
  progressCount: { color: oneOS.colors.textSecondary, fontSize: 9, width: 32, textAlign: "right" },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quickAction: { flexBasis: "48%", flexGrow: 1, minHeight: 76, borderRadius: oneOS.radius.md, borderWidth: 1, borderColor: oneOS.colors.border, backgroundColor: oneOS.colors.surface, paddingHorizontal: 15, paddingVertical: 14, justifyContent: "space-between" },
  quickActionAccent: { backgroundColor: oneOS.colors.accentSoft, borderColor: "rgba(185,167,255,0.27)" },
  quickSymbol: { color: oneOS.colors.mint, fontSize: 18, fontWeight: "700" },
  quickSymbolAccent: { color: oneOS.colors.accent },
  quickLabel: { color: oneOS.colors.text, fontSize: 12, fontWeight: "700", marginTop: 9 },
  quickLabelAccent: { color: "#D9D0FF" },
  modulePanel: { backgroundColor: oneOS.colors.surface, borderColor: oneOS.colors.border, borderWidth: 1, borderRadius: oneOS.radius.lg, paddingHorizontal: 14, overflow: "hidden" },
  moduleRow: { minHeight: 72, flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  moduleIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: oneOS.colors.accentSoft, alignItems: "center", justifyContent: "center", marginRight: 13 },
  moduleSymbol: { color: oneOS.colors.accent, fontSize: 16, fontWeight: "700" },
  moduleCopy: { flex: 1 },
  moduleTitle: { color: oneOS.colors.text, fontSize: 13, fontWeight: "700" },
  moduleSubtitle: { color: oneOS.colors.textMuted, fontSize: 10, marginTop: 4 },
  moduleTag: { color: oneOS.colors.mint, fontSize: 7, fontWeight: "800", letterSpacing: 1, marginRight: 8 },
  chevron: { color: oneOS.colors.textMuted, fontSize: 24, marginLeft: 5, marginTop: -3 },
  separator: { height: 1, backgroundColor: "rgba(220,226,255,0.07)", marginLeft: 53 },
  pressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
  footer: { alignItems: "center", marginTop: 48, paddingTop: 25, borderTopWidth: 1, borderTopColor: oneOS.colors.border },
  footerWordmark: { color: oneOS.colors.textSecondary, fontSize: 12, fontWeight: "900", letterSpacing: 3 },
  footerCaption: { color: oneOS.colors.textMuted, fontSize: 8, letterSpacing: 2, marginTop: 7, fontWeight: "700" },
  footerNote: { color: oneOS.colors.textMuted, fontSize: 10, marginTop: 18 },
});
