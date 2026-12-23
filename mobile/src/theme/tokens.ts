export const Colors = {
  // Matcha-Cream & Cocoa Espresso palette (Bintang Satriaji Coffee Order App)
  primary: "#4A352C",
  primaryAlt: "#5C4338",
  primaryDark: "#4A352C",
  primaryDeep: "#3E2C24",
  primarySoft: "#B8BC8F",
  primaryTint: "#E5E2C4",
  primaryIce: "#F3F1D6",

  // Crisp White & Soft Cream Surfaces
  background: "#FFFFFF",
  adminBackground: "#F7F7F5",
  surface: "#FFFFFF",
  surfaceWarm: "#F3F1D6",
  surfaceMuted: "#F7F7F7",
  border: "#E6E4DF",
  borderOlive: "#9C967A",
  divider: "#EFECE6",

  // Ink Hierarchy
  textPrimary: "#1E1B18",
  textDark: "#1E1B18",
  textSecondary: "#7A7670",
  textMuted: "#A5A19A",
  textWhite: "#FFFFFF",
  textWhiteMuted: "rgba(255, 255, 255, 0.75)",

  // Accents
  sage: "#B6BA8E",
  cream: "#F3F1D6",
  gold: "#C89B63",
  goldSoft: "#F3F1D6",
  goldDeep: "#4A352C",
  emerald: "#2E7D5B",
  emeraldSoft: "#EAF5EF",
  danger: "#C93B3B",
  dangerSoft: "#FDECEC",
  success: "#2E7D5B",
};

export const Radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
};

export const Shadows = {
  card: {
    shadowColor: "#1E1B18",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  floating: {
    shadowColor: "#3E2C24",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 5,
  },
};

export function formatRupiah(amount: number): string {
  return `Rp${amount.toLocaleString("id-ID")}`;
}
