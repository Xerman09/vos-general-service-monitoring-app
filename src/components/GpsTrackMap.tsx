import React, { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { colors, radius } from '../theme/tokens';
import type { GpsCoordinate, MovementPoint } from '../types/attendance';

interface GpsTrackMapProps {
  points: MovementPoint[];
  currentCoords: GpsCoordinate | null;
  isLive: boolean;
  height?: number;
}

interface SerializedPoint {
  lat: number;
  lng: number;
  kind: MovementPoint['kind'];
  mode: string;
  speedKmh: number;
  time: string;
}

function buildMapHtml(initialPayload: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body, #map { width: 100%; height: 100%; background: #EFECE6; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .leaflet-control-attribution { font-size: 9px !important; background: rgba(255,255,255,0.75) !important; }
    .fit-btn {
      position: absolute;
      bottom: 24px;
      right: 10px;
      z-index: 1000;
      background: rgba(11, 31, 58, 0.94);
      color: #F8FAFC;
      border: 1px solid rgba(148, 179, 219, 0.35);
      border-radius: 8px;
      padding: 6px 11px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.4px;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(4, 11, 22, 0.35);
    }
    .fit-btn:active { background: #132947; }
    .pulse-wrap { position: relative; width: 24px; height: 24px; }
    .pulse-ring {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      background: rgba(217, 154, 38, 0.3);
      animation: pulse 1.8s ease-out infinite;
    }
    .pulse-core {
      position: absolute;
      top: 5px;
      left: 5px;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #0B1F3A;
      border: 2.5px solid #FFFFFF;
      box-shadow: 0 1px 4px rgba(0,0,0,0.35);
    }
    .pin-start {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #0B1F3A;
      border: 2.5px solid #FFFFFF;
      box-shadow: 0 1px 4px rgba(0,0,0,0.3);
    }
    .pin-end {
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: #B91C1C;
      border: 2.5px solid #FFFFFF;
      box-shadow: 0 1px 4px rgba(0,0,0,0.3);
    }
    @keyframes pulse {
      0% { transform: scale(0.7); opacity: 0.9; }
      100% { transform: scale(2.1); opacity: 0; }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <button id="fitBtn" class="fit-btn" type="button">Fit Route</button>
  <script>
    var map = L.map('map', { zoomControl: true, attributionControl: true }).setView([14.5995, 120.9842], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    var routeGroup = L.layerGroup().addTo(map);
    var lastBounds = null;
    var hasInitializedView = false;

    function renderRoute(data) {
      routeGroup.clearLayers();
      var pts = Array.isArray(data.points) ? data.points : [];
      var live = data.currentCoords || null;
      var isLive = Boolean(data.isLive);

      var latLngs = pts.map(function(p) { return [p.lat, p.lng]; });
      if (isLive && live && typeof live.latitude === 'number' && typeof live.longitude === 'number') {
        var last = latLngs[latLngs.length - 1];
        if (!last || Math.abs(last[0] - live.latitude) > 0.00001 || Math.abs(last[1] - live.longitude) > 0.00001) {
          latLngs.push([live.latitude, live.longitude]);
        }
      }

      if (latLngs.length === 0) return;

      // Strava-style color-coded cased polyline segments (Vehicle = Amber, Walking = Royal Blue)
      if (latLngs.length >= 2) {
        L.polyline(latLngs, {
          color: '#FFFFFF',
          weight: 8.5,
          opacity: 0.92,
          lineJoin: 'round',
          lineCap: 'round'
        }).addTo(routeGroup);

        for (var s = 1; s < latLngs.length; s++) {
          var segPt = pts[s] || pts[pts.length - 1];
          var isVeh = segPt && segPt.mode === 'VEHICLE';
          L.polyline([latLngs[s - 1], latLngs[s]], {
            color: isVeh ? '#F59E0B' : '#2563EB',
            weight: 4.8,
            opacity: 1,
            lineJoin: 'round',
            lineCap: 'round'
          }).addTo(routeGroup);
        }
      }

      // Subtle breadcrumb waypoints along the route
      for (var i = 1; i < pts.length - 1; i++) {
        var wpVeh = pts[i].mode === 'VEHICLE';
        L.circleMarker([pts[i].lat, pts[i].lng], {
          radius: 3.5,
          color: wpVeh ? '#D97706' : '#1D4ED8',
          weight: 1.5,
          fillColor: '#FFFFFF',
          fillOpacity: 1
        }).bindPopup('<b>' + (wpVeh ? 'In Vehicle' : 'Walking') + ' (' + (pts[i].speedKmh || 0) + ' km/h)</b><br/>' + pts[i].time)
          .addTo(routeGroup);
      }

      // Start (TIME IN) pin
      if (pts.length > 0) {
        var start = pts[0];
        L.marker([start.lat, start.lng], {
          icon: L.divIcon({ className: '', html: '<div class="pin-start"></div>', iconSize: [14, 14], iconAnchor: [7, 7] })
        }).bindPopup('<b>Time In</b><br/>' + start.time).addTo(routeGroup);
      }

      // Live beacon or End (TIME OUT) pin
      var tip = latLngs[latLngs.length - 1];
      if (isLive) {
        if (live && live.accuracy && live.accuracy > 0 && live.accuracy < 120) {
          L.circle(tip, {
            radius: live.accuracy,
            color: '#D97706',
            weight: 1,
            fillColor: '#D97706',
            fillOpacity: 0.12
          }).addTo(routeGroup);
        }
        L.marker(tip, {
          icon: L.divIcon({
            className: '',
            html: '<div class="pulse-wrap"><div class="pulse-ring"></div><div class="pulse-core"></div></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          })
        }).bindPopup('<b>Current Location</b><br/>' + tip[0].toFixed(6) + ', ' + tip[1].toFixed(6)).addTo(routeGroup);
      } else if (pts.length > 1) {
        var end = pts[pts.length - 1];
        L.marker([end.lat, end.lng], {
          icon: L.divIcon({ className: '', html: '<div class="pin-end"></div>', iconSize: [14, 14], iconAnchor: [7, 7] })
        }).bindPopup('<b>' + (end.kind === 'TIME_OUT' ? 'Time Out' : 'Last Point') + '</b><br/>' + end.time).addTo(routeGroup);
      }

      lastBounds = L.latLngBounds(latLngs);
      if (!hasInitializedView) {
        fitRoute();
        hasInitializedView = true;
      } else if (isLive && tip) {
        // Smoothly follow live movement (Strava-style) while keeping user's zoom level
        map.panTo(tip, { animate: true, duration: 0.6 });
      }
    }

    function fitRoute() {
      if (!lastBounds) return;
      if (lastBounds.getNorthEast().equals(lastBounds.getSouthWest())) {
        map.setView(lastBounds.getCenter(), 17);
      } else {
        map.fitBounds(lastBounds, { padding: [36, 36], maxZoom: 18 });
      }
    }

    document.getElementById('fitBtn').addEventListener('click', fitRoute);

    window.updateTrack = function(payload) {
      try {
        var data = typeof payload === 'string' ? JSON.parse(payload) : payload;
        renderRoute(data);
      } catch (e) {}
    };

    window.addEventListener('message', function(event) {
      if (event && event.data && event.data.type === 'VOS_GPS_UPDATE') {
        renderRoute(event.data.payload);
      }
    });

    renderRoute(${initialPayload});
  </script>
</body>
</html>`;
}

export function GpsTrackMap({
  points,
  currentCoords,
  isLive,
  height = 280,
}: GpsTrackMapProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const webViewRef = useRef<{ injectJavaScript: (script: string) => void } | null>(null);

  const payload = useMemo(() => {
    const serializedPoints: SerializedPoint[] = points.map((p) => ({
      lat: p.latitude,
      lng: p.longitude,
      kind: p.kind,
      mode: p.mode ?? 'WALKING',
      speedKmh: p.speedKmh ?? 0,
      time: p.capturedAt.replace('T', ' '),
    }));
    return {
      points: serializedPoints,
      currentCoords: currentCoords
        ? {
            latitude: currentCoords.latitude,
            longitude: currentCoords.longitude,
            accuracy: currentCoords.accuracy,
          }
        : null,
      isLive,
    };
  }, [points, currentCoords, isLive]);

  // Keep initial HTML stable so the map never reloads/flickers on GPS updates
  const initialHtmlRef = useRef<string | null>(null);
  if (initialHtmlRef.current === null) {
    initialHtmlRef.current = buildMapHtml(JSON.stringify(payload));
  }

  // Push live GPS route updates cleanly without reloading the map
  useEffect(() => {
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'VOS_GPS_UPDATE', payload },
        '*'
      );
    } else if (webViewRef.current) {
      const encoded = JSON.stringify(JSON.stringify(payload));
      webViewRef.current.injectJavaScript(`window.updateTrack(${encoded}); true;`);
    }
  }, [payload]);

  const NativeWebView =
    Platform.OS !== 'web'
      ? (require('react-native-webview').WebView as React.ComponentType<any>)
      : null;

  return (
    <View style={[styles.container, { height }]}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          srcDoc={initialHtmlRef.current}
          title="Live GPS Route Track"
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block',
          }}
        />
      ) : NativeWebView ? (
        <NativeWebView
          ref={webViewRef}
          originWhitelist={['*']}
          source={{ html: initialHtmlRef.current }}
          javaScriptEnabled
          domStorageEnabled
          style={styles.webview}
        />
      ) : null}

      {/* Top-Right Minimal Map HUD Pill */}
      <View style={styles.hudPill} pointerEvents="none">
        <View
          style={[
            styles.hudDot,
            { backgroundColor: isLive ? colors.accent : colors.brandMuted },
          ]}
        />
        <Text style={styles.hudText}>{isLive ? 'LIVE ROUTE TRACK' : 'SHIFT ROUTE'}</Text>
      </View>

      {/* Bottom-Left Strava Mode Legend */}
      <View style={styles.legendPill} pointerEvents="none">
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: '#2563EB' }]} />
          <Text style={styles.legendText}>Walk</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendLine, { backgroundColor: '#F59E0B' }]} />
          <Text style={styles.legendText}>Vehicle</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.surfaceSubtle,
    position: 'relative',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  hudPill: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(11, 31, 58, 0.92)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  hudDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  hudText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: colors.inkOnBrand,
  },
  legendPill: {
    position: 'absolute',
    bottom: 24,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(11, 31, 58, 0.9)',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendLine: {
    width: 12,
    height: 3,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.inkOnBrand,
  },
});
