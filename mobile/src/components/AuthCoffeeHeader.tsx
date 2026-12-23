import React from "react";
import { Image, StyleSheet, View } from "react-native";

const COFFEE_HEADER_IMG = require("../../assets/auth-coffee-header.png");

/**
 * Minimalist steaming coffee-cup rim header matching Daily UI 001 (Stephanie He).
 */
export function AuthCoffeeHeader() {
  return (
    <View style={styles.wrap}>
      <Image source={COFFEE_HEADER_IMG} style={styles.image} resizeMode="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    aspectRatio: 600 / 280,
    backgroundColor: "#D6C7BA",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
});
