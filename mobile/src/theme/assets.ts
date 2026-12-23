import { ImageSourcePropType } from "react-native";
import { API_BASE_URL } from "@/services/api";

export const Images: Record<string, ImageSourcePropType> = {
  "logo-splash": require("../../assets/images/logo-splash.png"),
  "auth-hero": require("../../assets/images/auth-hero.png"),
  "auth-hero-alt": require("../../assets/images/auth-hero-alt.png"),
  "berry-lactose": require("../../assets/images/berry-lactose.png"),
  "biscoff-latte": require("../../assets/images/biscoff-latte.png"),
  "menu-americano-ice": require("../../assets/images/menu-americano-ice.png"),
  "menu-americano": require("../../assets/images/menu-americano-ice.png"),
  "menu-coffee-classic": require("../../assets/images/menu-coffee-classic.png"),
  "menu-biscoffe": require("../../assets/images/menu-biscoffe.png"),
  "menu-iced-chocolate": require("../../assets/images/menu-iced-chocolate.png"),
  "menu-iced-matcha": require("../../assets/images/menu-americano.png"),
  "menu-lychee-tea": require("../../assets/images/menu-iced-matcha.png"),
  "menu-onion-ring": require("../../assets/images/menu-lychee-tea.png"),
  "menu-tahu-cabe": require("../../assets/images/menu-onion-ring.png"),
  "menu-tempe": require("../../assets/images/menu-tahu-cabe.png"),
  "bank-bni": require("../../assets/images/bank-bni.png"),
  "bank-mandiri": require("../../assets/images/bank-mandiri.png"),
  "bank-bca": require("../../assets/images/bank-bca.png"),
  "bank-bri": require("../../assets/images/bank-bri.png"),
  "pay-qris": require("../../assets/images/pay-qris.png"),
  "pay-cash": require("../../assets/images/pay-cash.png"),
  "qris-code": require("../../assets/images/qris-code.png"),
  "avatar-default": require("../../assets/images/avatar-default.png"),
  "finish-cup": require("../../assets/images/finish-cup.png"),
};

export function getImageAsset(key: string): ImageSourcePropType {
  return Images[key] ?? Images["menu-americano-ice"];
}

export function getMenuImageSource(item: {
  imageKey: string;
  imageUrl?: string | null;
}): ImageSourcePropType {
  if (item.imageUrl) {
    const uri = item.imageUrl.startsWith("http") || item.imageUrl.startsWith("data:")
      ? item.imageUrl
      : `${API_BASE_URL}${item.imageUrl}`;
    return { uri };
  }
  return getImageAsset(item.imageKey);
}
