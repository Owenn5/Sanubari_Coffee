import React, { useEffect, useImperativeHandle, useRef } from "react";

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

export const LeafletMapView = React.forwardRef<LeafletMapHandle, LeafletMapViewProps>(
  function LeafletMapViewWeb({ html, height = 260, title = "Sanubari Map", onPinChange }, ref) {
    const iframeRef = useRef<HTMLIFrameElement | null>(null);

    useImperativeHandle(ref, () => ({
      setPin(lat: number, lng: number, focusUser = false) {
        iframeRef.current?.contentWindow?.postMessage(
          { type: "SANUBARI_SET_PIN", lat, lng, focusUser },
          "*"
        );
      },
      centerOn(lat: number, lng: number) {
        iframeRef.current?.contentWindow?.postMessage(
          { type: "SANUBARI_CENTER_ON", lat, lng },
          "*"
        );
      },
    }));

    useEffect(() => {
      if (!onPinChange) return;
      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type !== "SANUBARI_MAP_PIN") return;
        const lat = Number(event.data.lat);
        const lng = Number(event.data.lng);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          onPinChange(lat, lng);
        }
      };
      window.addEventListener("message", handleMessage);
      return () => window.removeEventListener("message", handleMessage);
    }, [onPinChange]);

    return (
      <iframe
        ref={iframeRef}
        title={title}
        srcDoc={html}
        style={{
          width: "100%",
          height,
          border: 0,
          display: "block",
        }}
      />
    );
  }
);
