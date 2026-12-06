export const oneOS = {
  colors: {
    background: "#090B11",
    backgroundRaised: "#10141D",
    surface: "rgba(255,255,255,0.055)",
    surfaceStrong: "#171C27",
    surfacePressed: "#202737",
    border: "rgba(220,226,255,0.11)",
    borderStrong: "rgba(220,226,255,0.18)",
    text: "#F5F6FC",
    textSecondary: "#A0A8BA",
    textMuted: "#727D92",
    accent: "#B9A7FF",
    accentSoft: "rgba(185,167,255,0.14)",
    mint: "#8BE0C1",
    mintSoft: "rgba(139,224,193,0.12)",
    amber: "#F0C98A",
    amberSoft: "rgba(240,201,138,0.12)",
    danger: "#FFB0B0",
    dangerSoft: "rgba(255,176,176,0.12)",
  },
  radius: { sm: 12, md: 18, lg: 24, xl: 30, pill: 999 },
  spacing: { xs: 6, sm: 10, md: 14, lg: 20, xl: 28, xxl: 36 },
} as const;

export type OneOSColor = keyof typeof oneOS.colors;
