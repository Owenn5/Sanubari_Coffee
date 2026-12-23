import React, { useImperativeHandle, useRef } from "react";
import { StyleSheet } from "react-native";
import { WebView, WebViewMessageEvent } from "react-native-webview";

export interface LeafletMapHandle {
  setPin: (lat: number, lng: number, focusUser?: boolean) => void;
  centerOn: (lat: number, lng: number) => void;
}

interface LeafletMapViewProps {
  html: string;
  height?: number;
  title?: string;
  onPinChange?: (lat: number, lng: number) => void;
}

const NativeWebView = WebView as unknown as React.ComponentType<any>;

export const LeafletMapView = React.forwardRef<LeafletMapHandle, LeafletMapViewProps>(
  function LeafletMapViewNative({ html, height = 260, onPinChange }, ref) {
    const webViewRef = useRef<{ injectJavaScript?: (js: string) => void } | null>(null);

    useImperativeHandle(ref, () => ({
      setPin(lat: number, lng: number, focusUser = false) {
        webViewRef.current?.injectJavaScript?.(
          `window.__sanubariSetPin && window.__sanubariSetPin(${lat}, ${lng}, ${focusUser}); true;`
        );
      },
      centerOn(lat: number, lng: number) {
        webViewRef.current?.injectJavaScript?.(
          `window.__sanubariCenterOn && window.__sanubariCenterOn(${lat}, ${lng}); true;`
        );
      },
    }));

    const handleMessage = (event: WebViewMessageEvent) => {
      if (!onPinChange) return;
      try {
        const payload = JSON.parse(event.nativeEvent.data);
        if (payload?.type === "SANUBARI_MAP_PIN") {
          const lat = Number(payload.lat);
          const lng = Number(payload.lng);
          if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
            onPinChange(lat, lng);
          }
        }
      } catch {
        // ignore non-JSON messages
      }
    };

    return (
      <NativeWebView
        ref={webViewRef}
        originWhitelist={["*"]}
        source={{ html, baseUrl: "https://sanubaricoffee.local/" }}
        style={[styles.webview, { height }]}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        onMessage={handleMessage}
      />
    );
  }
);

const styles = StyleSheet.create({
  webview: {
    flex: 1,
    width: "100%",
    backgroundColor: "#F3F1D6",
  },
});
