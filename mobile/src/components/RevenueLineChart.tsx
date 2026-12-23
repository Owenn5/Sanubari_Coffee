import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import { Colors } from "@/theme/tokens";

export interface TrendPoint {
  day: string;
  revenue: number;
  profit?: number;
  orders?: number;
}

interface RevenueLineChartProps {
  data: TrendPoint[];
  height?: number;
  variant?: "light" | "dark";
  showValues?: boolean;
  showProfit?: boolean;
}

function formatCompactRupiah(val: number): string {
  if (val <= 0) return "0";
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(0)}k`;
  }
  return String(val);
}

export function RevenueLineChart({
  data,
  height = 160,
  variant = "light",
  showValues = true,
  showProfit = false,
}: RevenueLineChartProps) {
  const [plotWidth, setPlotWidth] = useState(0);
  const drawAnim = useRef(new Animated.Value(0)).current;
  const dotsAnim = useRef(new Animated.Value(0)).current;

  const dataKey = useMemo(
    () => data.map((d) => `${d.day}:${d.revenue}:${d.profit ?? ""}`).join("|"),
    [data]
  );

  useEffect(() => {
    if (plotWidth <= 0) return;
    drawAnim.setValue(0);
    dotsAnim.setValue(0);

    Animated.parallel([
      Animated.timing(drawAnim, {
        toValue: 1,
        duration: 460,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(dotsAnim, {
        toValue: 1,
        duration: 380,
        delay: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
  }, [dataKey, plotWidth, drawAnim, dotsAnim]);

  const revealWidth = drawAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, Math.max(plotWidth, 1)],
  });
  const dotsTranslateY = dotsAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [6, 0],
  });

  const isDark = variant === "dark";
  const revLineColor = isDark ? "#F3F1D6" : "#4A352C";
  const revDotFill = isDark ? "#FFFFFF" : "#4A352C";
  const profitLineColor = "#2E7D5B";
  const profitDotFill = "#2E7D5B";
  const dotZeroFill = isDark ? "rgba(255,255,255,0.35)" : "#D6D2C7";
  const dotBorder = isDark ? Colors.primaryDeep : "#FFFFFF";
  const gridColor = isDark ? "rgba(255,255,255,0.12)" : "#EFECE6";
  const labelColor = isDark ? "rgba(255,255,255,0.72)" : Colors.textSecondary;
  const valueColor = isDark ? "#FFFFFF" : "#3E2C24";
  const yAxisColor = isDark ? "rgba(255,255,255,0.6)" : Colors.textMuted;

  const normalized = data.map((d) => ({
    ...d,
    profitVal: d.profit !== undefined ? d.profit : Math.round(d.revenue * 0.65),
  }));

  const maxVal = Math.max(
    1,
    ...normalized.map((d) => Math.max(d.revenue, showProfit ? d.profitVal : 0))
  );
  const hasAny = normalized.some((d) => d.revenue > 0);

  const topPad = showValues ? 22 : 12;
  const bottomPad = 14;
  const plotHeight = Math.max(64, height - 26);
  const usableHeight = plotHeight - topPad - bottomPad;

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - plotWidth) > 1) {
      setPlotWidth(w);
    }
  };

  const count = Math.max(1, normalized.length);
  const padX = plotWidth > 0 ? Math.min(26, plotWidth / (count * 2)) : 16;
  const usableWidth = Math.max(0, plotWidth - padX * 2);

  const revPoints = normalized.map((item, idx) => {
    const x =
      count === 1 ? plotWidth / 2 : padX + (idx / (count - 1)) * usableWidth;
    const ratio = hasAny ? item.revenue / maxVal : 0;
    const y = topPad + (1 - ratio) * usableHeight;
    return { ...item, x, y };
  });

  const profitPoints = normalized.map((item, idx) => {
    const x =
      count === 1 ? plotWidth / 2 : padX + (idx / (count - 1)) * usableWidth;
    const ratio = hasAny ? item.profitVal / maxVal : 0;
    const y = topPad + (1 - ratio) * usableHeight;
    return { ...item, x, y };
  });

  const strokeWidth = isDark ? 2.5 : 2.5;
  const dotSize = isDark ? 9 : 9.5;

  const renderSegments = (
    pts: { day: string; x: number; y: number }[],
    color: string,
    keyPrefix: string
  ) =>
    pts.slice(0, -1).map((p1, idx) => {
      const p2 = pts[idx + 1];
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const length = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      return (
        <View
          key={`${keyPrefix}-${p1.day}-${p2.day}`}
          style={[
            styles.segment,
            {
              width: length,
              height: strokeWidth,
              borderRadius: strokeWidth / 2,
              backgroundColor: color,
              left: mx - length / 2,
              top: my - strokeWidth / 2,
              transform: [{ rotate: `${angle}rad` }],
            },
          ]}
        />
      );
    });

  return (
    <View style={styles.wrapper}>
      {showProfit && (
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: revLineColor }]} />
            <Text style={styles.legendText}>Revenue</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: profitLineColor }]} />
            <Text style={styles.legendText}>Est. Profit (65%)</Text>
          </View>
        </View>
      )}

      <View style={styles.chartBody}>
        {!isDark && (
          <View
            style={[
              styles.yAxis,
              { height: plotHeight, paddingTop: topPad - 6, paddingBottom: bottomPad - 6 },
            ]}
          >
            <Text style={[styles.yLabel, { color: yAxisColor }]}>
              {hasAny ? formatCompactRupiah(maxVal) : "100k"}
            </Text>
            <Text style={[styles.yLabel, { color: yAxisColor }]}>
              {hasAny ? formatCompactRupiah(Math.round(maxVal / 2)) : "50k"}
            </Text>
            <Text style={[styles.yLabel, { color: yAxisColor }]}>0</Text>
          </View>
        )}

        <View style={styles.plotCol}>
          <View style={[styles.plotArea, { height: plotHeight }]} onLayout={handleLayout}>
            {/* Horizontal grid lines */}
            {[0, 0.5, 1].map((frac) => (
              <View
                key={frac}
                style={[
                  styles.gridLine,
                  { top: topPad + frac * usableHeight, backgroundColor: gridColor },
                ]}
              />
            ))}

            {/* Animated left-to-right draw clip for Profit & Revenue lines */}
            {plotWidth > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[styles.lineClip, { width: revealWidth }]}
              >
                {showProfit && renderSegments(profitPoints, profitLineColor, "prof")}
                {renderSegments(revPoints, revLineColor, "rev")}
              </Animated.View>
            )}

            {/* Animated fade + rise layer for dots & value labels */}
            {plotWidth > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    opacity: dotsAnim,
                    transform: [{ translateY: dotsTranslateY }],
                  },
                ]}
              >
                {/* Profit dots */}
                {showProfit &&
                  profitPoints.map((pt, idx) => {
                    const active = pt.profitVal > 0;
                    const d = active ? dotSize - 1 : dotSize - 2.5;
                    return (
                      <View
                        key={`pdot-${idx}-${pt.day}`}
                        style={[
                          styles.dot,
                          {
                            width: d,
                            height: d,
                            borderRadius: d / 2,
                            left: pt.x - d / 2,
                            top: pt.y - d / 2,
                            backgroundColor: active ? profitDotFill : dotZeroFill,
                            borderColor: dotBorder,
                            borderWidth: 1.5,
                          },
                        ]}
                      />
                    );
                  })}

                {/* Revenue dots & value labels */}
                {revPoints.map((pt, idx) => {
                  const active = pt.revenue > 0;
                  const d = active ? dotSize : dotSize - 2;
                  return (
                    <React.Fragment key={`rdot-${idx}-${pt.day}`}>
                      {showValues && active && (
                        <View
                          style={[
                            styles.valTag,
                            { left: pt.x - 24, top: Math.max(0, pt.y - 21) },
                          ]}
                        >
                          <Text style={[styles.valText, { color: valueColor }]} numberOfLines={1}>
                            {formatCompactRupiah(pt.revenue)}
                          </Text>
                        </View>
                      )}
                      <View
                        style={[
                          styles.dot,
                          {
                            width: d,
                            height: d,
                            borderRadius: d / 2,
                            left: pt.x - d / 2,
                            top: pt.y - d / 2,
                            backgroundColor: active ? revDotFill : dotZeroFill,
                            borderColor: dotBorder,
                            borderWidth: active ? 2 : 1.5,
                          },
                        ]}
                      />
                    </React.Fragment>
                  );
                })}
              </Animated.View>
            )}
          </View>

          {/* X-axis day labels */}
          <View style={styles.xAxisRow}>
            {revPoints.map((pt, idx) => (
              <View
                key={`lbl-${idx}-${pt.day}`}
                style={[
                  styles.xLabelWrap,
                  plotWidth > 0
                    ? { position: "absolute", left: pt.x - 18, width: 36 }
                    : { flex: 1 },
                ]}
              >
                <Text
                  style={[
                    styles.xLabel,
                    count > 8 && { fontSize: 9.5 },
                    { color: labelColor },
                    pt.revenue > 0 && {
                      fontWeight: "700",
                      color: isDark ? "#FFFFFF" : "#111827",
                    },
                  ]}
                  numberOfLines={1}
                >
                  {pt.day}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { width: "100%" },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  legendText: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#6B7280",
  },
  chartBody: { flexDirection: "row", alignItems: "flex-start" },
  yAxis: {
    width: 36,
    justifyContent: "space-between",
    alignItems: "flex-end",
    paddingRight: 8,
  },
  yLabel: { fontSize: 10, fontWeight: "600" },
  plotCol: { flex: 1 },
  plotArea: { position: "relative", width: "100%" },
  lineClip: {
    position: "absolute",
    top: 0,
    left: 0,
    bottom: 0,
    overflow: "hidden",
  },
  gridLine: { position: "absolute", left: 0, right: 0, height: 1 },
  segment: { position: "absolute" },
  dot: { position: "absolute" },
  valTag: { position: "absolute", width: 48, alignItems: "center" },
  valText: { fontSize: 10, fontWeight: "700" },
  xAxisRow: {
    position: "relative",
    height: 22,
    flexDirection: "row",
    alignItems: "center",
    marginTop: 2,
  },
  xLabelWrap: { alignItems: "center" },
  xLabel: { fontSize: 11, fontWeight: "600" },
});
