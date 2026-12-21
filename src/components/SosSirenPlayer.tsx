import React, { useEffect } from 'react';
import { Platform, Vibration, View } from 'react-native';

const SIREN_HTML = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /></head>
<body>
<script>
  (function() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 880;
      gain.gain.value = 0.28;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      var high = true;
      setInterval(function() {
        high = !high;
        osc.frequency.setTargetAtTime(high ? 1180 : 760, ctx.currentTime, 0.06);
      }, 420);
    } catch (e) {}
  })();
</script>
</body>
</html>`;

interface WebAudioState {
  ctx: AudioContext;
  osc: OscillatorNode;
  timer: ReturnType<typeof setInterval>;
}

let webAudioState: WebAudioState | null = null;

export function startWebSiren(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  if (webAudioState) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 880;
    gain.gain.value = 0.22;

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    let high = true;
    const timer = setInterval(() => {
      high = !high;
      try {
        osc.frequency.setTargetAtTime(high ? 1180 : 760, ctx.currentTime, 0.06);
      } catch {
        // Ignore if closed
      }
    }, 420);

    webAudioState = { ctx, osc, timer };
  } catch {
    // Ignore autoplay/device audio errors
  }
}

export function stopWebSiren(): void {
  if (!webAudioState) return;
  try {
    clearInterval(webAudioState.timer);
    webAudioState.osc.stop();
    webAudioState.osc.disconnect();
    webAudioState.ctx.close().catch(() => {});
  } catch {
    // Ignore cleanup errors
  }
  webAudioState = null;
}

interface SosSirenPlayerProps {
  active: boolean;
}

/**
 * Plays a loud emergency dual-tone siren + urgent vibration pattern while `active` is true.
 * Uses Web Audio API on Web and an embedded audio WebView + hardware vibration on Android/iOS.
 */
export function SosSirenPlayer({ active }: SosSirenPlayerProps) {
  useEffect(() => {
    if (!active) {
      stopWebSiren();
      if (Platform.OS !== 'web') {
        Vibration.cancel();
      }
      return;
    }

    if (Platform.OS === 'web') {
      startWebSiren();
    } else {
      // Urgent repeating SOS vibration pattern
      Vibration.vibrate([0, 450, 180, 450, 180, 650], true);
    }

    return () => {
      stopWebSiren();
      if (Platform.OS !== 'web') {
        Vibration.cancel();
      }
    };
  }, [active]);

  if (!active || Platform.OS === 'web') return null;

  const NativeWebView = require('react-native-webview').WebView as React.ComponentType<any>;
  return (
    <View style={{ width: 0, height: 0, overflow: 'hidden', position: 'absolute' }} pointerEvents="none">
      <NativeWebView
        originWhitelist={['*']}
        source={{ html: SIREN_HTML }}
        javaScriptEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
      />
    </View>
  );
}
