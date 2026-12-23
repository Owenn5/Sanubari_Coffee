import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { LeafletMapHandle, LeafletMapView } from "@/components/LeafletMapView";
import {
  DeliveryLocation,
  FulfillmentMode,
  STORE_LOCATION,
} from "@/context/CartContext";
import { Colors, formatRupiah, Radii, Shadows } from "@/theme/tokens";

const MAX_DELIVERY_KM = 10;

function calcDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  const straight = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(0.3, Math.round(straight * 1.25 * 10) / 10);
}

function calcFeeFromKm(km: number): number {
  const raw = 6000 + km * 1500;
  return Math.max(8000, Math.round(raw / 1000) * 1000);
}

function calcEtaFromKm(km: number): string {
  const min = Math.max(10, Math.round(10 + km * 2.5));
  return `${min}–${min + 5} min`;
}

function buildInteractiveLeafletHtml(
  isStoreOnly: boolean,
  storeLat: number,
  storeLng: number,
  destLat: number,
  destLng: number
): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .hint-pill {
      position: absolute; bottom: 10px; left: 50%; transform: translateX(-50%);
      z-index: 999; background: rgba(29, 23, 20, 0.88); color: #fff;
      font-size: 11px; font-weight: 600; padding: 6px 12px; border-radius: 999px;
      pointer-events: none; white-space: nowrap; box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    }
    .store-pin {
      width: 28px; height: 28px; border-radius: 50%; background: #1D1714;
      border: 3px solid #fff; color: #fff; display: flex; align-items: center;
      justify-content: center; font-size: 13px; box-shadow: 0 2px 8px rgba(0,0,0,0.35);
    }
    .user-pin {
      width: 30px; height: 30px; border-radius: 50%; background: #8C6F52;
      border: 3px solid #fff; color: #fff; display: flex; align-items: center;
      justify-content: center; font-size: 14px; box-shadow: 0 2px 8px rgba(0,0,0,0.35);
      cursor: grab;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  ${isStoreOnly ? "" : '<div class="hint-pill">Tap map or drag pin to set delivery location</div>'}
  <script>
    const storePos = [${storeLat}, ${storeLng}];
    const destPos = [${destLat}, ${destLng}];
    const isStoreOnly = ${isStoreOnly ? "true" : "false"};

    const map = L.map('map', { zoomControl: true }).setView(isStoreOnly ? storePos : destPos, isStoreOnly ? 16 : 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const storeIcon = L.divIcon({ className: '', html: '<div class="store-pin">☕</div>', iconSize: [28, 28], iconAnchor: [14, 14] });
    L.marker(storePos, { icon: storeIcon })
      .addTo(map)
      .bindPopup('<b>Sanubari Coffee (Tlogomas)</b><br/>Ruko Tlogomas No. 37');

    if (!isStoreOnly) {
      L.circle(storePos, {
        radius: ${MAX_DELIVERY_KM * 1000},
        color: '#8C6F52',
        weight: 1.5,
        dashArray: '5, 6',
        fillColor: '#8C6F52',
        fillOpacity: 0.06,
      }).addTo(map);

      const userIcon = L.divIcon({ className: '', html: '<div class="user-pin">📍</div>', iconSize: [30, 30], iconAnchor: [15, 15] });
      const userMarker = L.marker(destPos, { icon: userIcon, draggable: true })
        .addTo(map)
        .bindPopup('<b>Delivery Point</b>');

      const routeLine = L.polyline([storePos, destPos], {
        color: '#8C6F52', weight: 3, dashArray: '6, 8', opacity: 0.85
      }).addTo(map);

      map.fitBounds(L.latLngBounds([storePos, destPos]).pad(0.28));

      function notifyApp(lat, lng) {
        routeLine.setLatLngs([storePos, [lat, lng]]);
        const payload = { type: 'SANUBARI_MAP_PIN', lat: lat, lng: lng };
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        } else if (window.parent && window.parent.postMessage) {
          window.parent.postMessage(payload, '*');
        }
      }

      map.on('click', function(e) {
        userMarker.setLatLng(e.latlng);
        notifyApp(e.latlng.lat, e.latlng.lng);
      });

      userMarker.on('dragend', function() {
        const pos = userMarker.getLatLng();
        notifyApp(pos.lat, pos.lng);
      });

      window.__sanubariSetPin = function(lat, lng, focusUser) {
        const next = [lat, lng];
        userMarker.setLatLng(next);
        routeLine.setLatLngs([storePos, next]);
        if (focusUser) {
          map.setView(next, 16, { animate: true });
        } else {
          map.fitBounds(L.latLngBounds([storePos, next]).pad(0.28));
        }
      };

      window.addEventListener('message', function(ev) {
        if (ev.data && ev.data.type === 'SANUBARI_SET_PIN') {
          window.__sanubariSetPin(ev.data.lat, ev.data.lng, Boolean(ev.data.focusUser));
        }
      });
    } else {
      window.__sanubariCenterOn = function(lat, lng) {
        map.setView([lat, lng], 16, { animate: true });
      };
      window.addEventListener('message', function(ev) {
        if (ev.data && ev.data.type === 'SANUBARI_CENTER_ON') {
          window.__sanubariCenterOn(ev.data.lat, ev.data.lng);
        }
      });
    }
  </script>
</body>
</html>`;
}

interface DeliveryMapModalProps {
  visible: boolean;
  mode: FulfillmentMode;
  location: DeliveryLocation;
  onClose: () => void;
  onConfirm: (loc: DeliveryLocation) => void;
}

export function DeliveryMapModal({
  visible,
  mode,
  location,
  onClose,
  onConfirm,
}: DeliveryMapModalProps) {
  const [selected, setSelected] = useState<DeliveryLocation>(location);
  const [customAddress, setCustomAddress] = useState(location.address);
  const [note, setNote] = useState(location.note || "");
  const [resolvingAddr, setResolvingAddr] = useState(false);
  const [locating, setLocating] = useState(false);
  const mapRef = useRef<LeafletMapHandle | null>(null);

  useEffect(() => {
    if (visible) {
      setSelected(location);
      setCustomAddress(location.address);
      setNote(location.note || "");
    }
  }, [visible, location]);

  const isStorePreview = mode === "PICKUP";
  const isTooFar = !isStorePreview && selected.distanceKm > MAX_DELIVERY_KM;

  const mapHtml = useMemo(
    () =>
      buildInteractiveLeafletHtml(
        isStorePreview,
        STORE_LOCATION.lat,
        STORE_LOCATION.lng,
        location.lat,
        location.lng
      ),
    [isStorePreview, visible] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const handlePinCoords = useCallback((lat: number, lng: number) => {
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    const km = calcDistanceKm(STORE_LOCATION.lat, STORE_LOCATION.lng, lat, lng);
    const fee = calcFeeFromKm(km);
    const eta = calcEtaFromKm(km);

    setSelected((prev) => ({
      ...prev,
      label: "Pinned Location",
      lat,
      lng,
      distanceKm: km,
      fee,
      eta,
    }));
    setCustomAddress(`Pinned (${lat.toFixed(5)}, ${lng.toFixed(5)}), Malang`);

    setResolvingAddr(true);
    fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      { headers: { Accept: "application/json", "User-Agent": "SanubariCoffeeApp/1.0" } }
    )
      .then((r) => r.json())
      .then((data) => {
        if (data?.display_name) {
          const parts = String(data.display_name)
            .split(",")
            .slice(0, 3)
            .map((s) => s.trim())
            .join(", ");
          const shortLabel = data.name || data.address?.road || "Pinned Location";
          setCustomAddress(parts);
          setSelected((prev) => ({ ...prev, label: shortLabel, address: parts }));
        }
      })
      .catch(() => {})
      .finally(() => setResolvingAddr(false));
  }, []);

  const mapLat = isStorePreview ? STORE_LOCATION.lat : selected.lat;
  const mapLng = isStorePreview ? STORE_LOCATION.lng : selected.lng;

  const openExternalMaps = () => {
    const url = isStorePreview
      ? STORE_LOCATION.mapsUrl
      : `https://www.google.com/maps/search/?api=1&query=${mapLat},${mapLng}`;
    Linking.openURL(url).catch(() => {});
  };

  const moveMapPin = useCallback(
    (lat: number, lng: number, focusUser = false) => {
      if (isStorePreview) {
        mapRef.current?.centerOn(lat, lng);
      } else {
        mapRef.current?.setPin(lat, lng, focusUser);
      }
    },
    [isStorePreview]
  );

  const handleCenterMyLocation = async () => {
    setLocating(true);
    try {
      let lat: number;
      let lng: number;

      if (Platform.OS === "web") {
        if (typeof navigator === "undefined" || !navigator.geolocation) {
          Alert.alert("Location Unavailable", "Browser tidak mendukung GPS/Geolocation.");
          return;
        }
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
          });
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          Alert.alert(
            "Izin Lokasi Ditolak",
            "Aktifkan izin lokasi di pengaturan HP agar peta bisa mendeteksi posisi Anda."
          );
          return;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      }

      moveMapPin(lat, lng, true);
      if (!isStorePreview) {
        handlePinCoords(lat, lng);
      }
    } catch {
      Alert.alert(
        "Gagal Mendeteksi Lokasi",
        "Pastikan GPS aktif atau pilih titik langsung di peta."
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSave = () => {
    onConfirm({
      ...selected,
      address: customAddress.trim() || selected.address,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          {/* Top Bar */}
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.backCircle} onPress={onClose}>
              <Ionicons name="chevron-back" size={20} color={Colors.primaryDeep} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {isStorePreview ? "STORE LOCATION" : "INTERACTIVE DELIVERY MAP"}
            </Text>
            <TouchableOpacity style={styles.backCircle} onPress={openExternalMaps}>
              <Ionicons name="open-outline" size={18} color={Colors.primaryDeep} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
            {/* Interactive Leaflet Map (Web iframe + Android/iOS WebView via platform files) */}
            <View style={styles.mapFrame}>
              <LeafletMapView
                ref={mapRef}
                html={mapHtml}
                height={260}
                title="Sanubari Interactive Map"
                onPinChange={isStorePreview ? undefined : handlePinCoords}
              />

              {/* Floating "Center on My Location" GPS Button */}
              <TouchableOpacity
                style={styles.locateBtn}
                onPress={handleCenterMyLocation}
                disabled={locating}
                activeOpacity={0.85}
              >
                {locating ? (
                  <ActivityIndicator size="small" color={Colors.primaryDeep} />
                ) : (
                  <Ionicons name="locate" size={20} color={Colors.primaryDeep} />
                )}
              </TouchableOpacity>
            </View>

            {isStorePreview ? (
              <View style={styles.storeInfoCard}>
                <Text style={styles.storeName}>{STORE_LOCATION.label}</Text>
                <Text style={styles.storeAddr}>{STORE_LOCATION.address}</Text>
                <View style={styles.storeHoursRow}>
                  <Ionicons name="time-outline" size={15} color={Colors.primary} />
                  <Text style={styles.storeHoursText}>Open Daily • 08:00 – 22:00 WIB</Text>
                </View>
              </View>
            ) : (
              <>
                {/* Distance & Fee Strip */}
                <View style={styles.etaStrip}>
                  <View style={styles.etaItem}>
                    <Text style={styles.etaLabel}>Distance</Text>
                    <Text style={[styles.etaVal, isTooFar && { color: Colors.danger }]}>
                      {selected.distanceKm} km
                    </Text>
                  </View>
                  <View style={styles.etaDivider} />
                  <View style={styles.etaItem}>
                    <Text style={styles.etaLabel}>Est. Delivery</Text>
                    <Text style={styles.etaVal}>{isTooFar ? "—" : selected.eta}</Text>
                  </View>
                  <View style={styles.etaDivider} />
                  <View style={styles.etaItem}>
                    <Text style={styles.etaLabel}>Delivery Fee</Text>
                    <Text style={styles.etaVal}>
                      {isTooFar ? "—" : formatRupiah(selected.fee)}
                    </Text>
                  </View>
                </View>

                {isTooFar && (
                  <View style={styles.outOfRangeBanner}>
                    <Ionicons name="alert-circle" size={18} color={Colors.danger} />
                    <Text style={styles.outOfRangeText}>
                      Outside delivery area ({selected.distanceKm} km). Maximum delivery distance is{" "}
                      {MAX_DELIVERY_KM} km from Sanubari Coffee (Tlogomas).
                    </Text>
                  </View>
                )}

                {/* Full Address Input */}
                <View style={styles.addrLabelRow}>
                  <Text style={styles.sectionLabel}>Delivery Address</Text>
                  {resolvingAddr && (
                    <Text style={styles.resolvingText}>Finding street name...</Text>
                  )}
                </View>
                <TextInput
                  style={styles.input}
                  value={customAddress}
                  onChangeText={setCustomAddress}
                  placeholder="Enter street address, building, house number..."
                  placeholderTextColor={Colors.textMuted}
                />

                {/* Courier Notes */}
                <Text style={styles.sectionLabel}>Notes for Courier (Optional)</Text>
                <TextInput
                  style={styles.input}
                  value={note}
                  onChangeText={setNote}
                  placeholder="e.g. Leave at lobby / call upon arrival"
                  placeholderTextColor={Colors.textMuted}
                />
              </>
            )}
          </ScrollView>

          <TouchableOpacity
            style={[styles.confirmBtn, isTooFar && styles.confirmBtnDisabled]}
            onPress={isStorePreview ? onClose : handleSave}
            disabled={isTooFar}
            activeOpacity={0.9}
          >
            <Text style={styles.confirmText}>
              {isStorePreview
                ? "Got It"
                : isTooFar
                  ? `Outside Delivery Area (Max ${MAX_DELIVERY_KM} km)`
                  : `Confirm Delivery • ${formatRupiah(selected.fee)}`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(29, 23, 20, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
    maxHeight: "92%",
    maxWidth: 600,
    width: "100%",
    alignSelf: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  backCircle: {
    width: 38,
    height: 38,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    color: Colors.textPrimary,
    letterSpacing: 1.3,
  },
  scrollBody: {
    paddingBottom: 14,
  },
  mapFrame: {
    width: "100%",
    height: 260,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: Colors.surfaceWarm,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 14,
  },
  nativeWebView: {
    flex: 1,
    width: "100%",
    height: 260,
    backgroundColor: Colors.surfaceWarm,
  },
  locateBtn: {
    position: "absolute",
    right: 12,
    bottom: 42,
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: Colors.border,
    ...Shadows.card,
  },
  storeInfoCard: {
    backgroundColor: Colors.surfaceWarm,
    borderRadius: Radii.md,
    padding: 16,
    gap: 4,
  },
  storeName: { fontSize: 16, fontWeight: "700", color: Colors.textPrimary },
  storeAddr: { fontSize: 13, color: Colors.textSecondary, lineHeight: 19 },
  storeHoursRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  storeHoursText: { fontSize: 12.5, fontWeight: "600", color: Colors.primary },
  etaStrip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.surfaceWarm,
    borderRadius: Radii.md,
    paddingVertical: 12,
    paddingHorizontal: 10,
    marginBottom: 16,
  },
  etaItem: { flex: 1, alignItems: "center" },
  etaLabel: { fontSize: 11, color: Colors.textSecondary },
  etaVal: { fontSize: 13.5, fontWeight: "700", color: Colors.textPrimary, marginTop: 2 },
  etaDivider: { width: 1, height: 26, backgroundColor: Colors.border },
  outOfRangeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.dangerSoft,
    borderRadius: Radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  outOfRangeText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: Colors.danger,
    lineHeight: 17,
  },
  addrLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resolvingText: {
    fontSize: 11,
    color: Colors.primary,
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  input: {
    height: 46,
    backgroundColor: Colors.surfaceWarm,
    borderRadius: Radii.md,
    paddingHorizontal: 14,
    fontSize: 13.5,
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 12,
  },
  confirmBtn: {
    height: 50,
    backgroundColor: Colors.primaryDeep,
    borderRadius: Radii.pill,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  confirmBtnDisabled: {
    backgroundColor: Colors.textMuted,
  },
  confirmText: {
    color: Colors.textWhite,
    fontSize: 14.5,
    fontWeight: "700",
  },
});
