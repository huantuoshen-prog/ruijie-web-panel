import { useEffect, useRef } from "react";
import type { ThemePreset } from "../lib/types";

interface TelemetryScopeProps {
  online: boolean | null;
  daemonRunning: boolean;
  daemonUptime: string;
  daemonState: string;
  pid: string;
  pulseNonce: number;
  theme: ThemePreset;
  reducedMotion: boolean;
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function TelemetryScope({
  online,
  daemonRunning,
  daemonUptime,
  daemonState,
  pid,
  pulseNonce,
  theme,
  reducedMotion
}: TelemetryScopeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spikeRef = useRef(0);
  const lastPulseRef = useRef(pulseNonce);

  const stateRef = useRef({ online, daemonRunning, theme, reducedMotion });
  stateRef.current = { online, daemonRunning, theme, reducedMotion };

  useEffect(() => {
    if (pulseNonce !== lastPulseRef.current) {
      lastPulseRef.current = pulseNonce;
      spikeRef.current = 1;
    }
  }, [pulseNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.getContext !== "function" || /jsdom/i.test(navigator.userAgent)) {
      return;
    }
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const historyA = new Array<number>(96).fill(0.5);
    const historyB = new Array<number>(96).fill(0.5);
    const curRgb: [number, number, number] = [0, 240, 160];
    let raf = 0;
    let t = 0;

    const draw = () => {
      if (!ctx) return;
      const { online: isOnline, daemonRunning: isDaemon, theme: th, reducedMotion: reduced } =
        stateRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) {
        if (!reduced) raf = window.requestAnimationFrame(draw);
        return;
      }

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      const okHex = th === "light" ? "#0f8a52" : "#00f0a0";
      const accentHex = th === "light" ? "#e63900" : "#ff4d1a";
      const badHex = th === "light" ? "#d92638" : "#ff3b52";
      const offHex = th === "light" ? "#94a3b8" : "#475569";
      const gridCol = th === "light" ? "rgba(18,18,16,0.08)" : "rgba(255,255,255,0.055)";

      const targetRgb = hexRgb(!isDaemon ? offHex : isOnline ? okHex : badHex);
      for (let i = 0; i < 3; i++) {
        curRgb[i] += (targetRgb[i] - curRgb[i]) * 0.08;
      }
      const traceAColor = `rgb(${Math.round(curRgb[0])}, ${Math.round(curRgb[1])}, ${Math.round(curRgb[2])})`;
      const traceAFillTop = `rgba(${Math.round(curRgb[0])}, ${Math.round(curRgb[1])}, ${Math.round(curRgb[2])}, 0.24)`;
      const traceAFillBot = `rgba(${Math.round(curRgb[0])}, ${Math.round(curRgb[1])}, ${Math.round(curRgb[2])}, 0.0)`;

      spikeRef.current *= 0.9;
      let valA = 0.5;
      let valB = 0.5;
      if (!isDaemon) {
        valA = 0.5;
        valB = 0.5;
      } else if (isOnline) {
        valA =
          0.5 +
          Math.sin(t * 0.14) * 0.16 +
          Math.sin(t * 0.37) * 0.08 -
          spikeRef.current * 0.32;
        valB = 0.5 + Math.cos(t * 0.09) * 0.11;
      } else {
        valA = 0.5 + (Math.sin(t * 0.85) * 0.06 + (Math.random() - 0.5) * 0.06);
        valB = 0.5 + Math.sin(t * 0.22) * 0.04;
      }

      historyA.push(Math.max(0.08, Math.min(0.92, valA)));
      historyA.shift();
      historyB.push(Math.max(0.12, Math.min(0.88, valB)));
      historyB.shift();

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = gridCol;
      ctx.lineWidth = 1;
      for (let x = 24; x < w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 18; y < h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      ctx.save();
      ctx.beginPath();
      historyB.forEach((v, idx) => {
        const x = (idx / (historyB.length - 1)) * (w - 10);
        const y = v * h;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = isDaemon ? 0.42 : 0.16;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      historyA.forEach((v, idx) => {
        const x = (idx / (historyA.length - 1)) * (w - 10);
        const y = v * h;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(w - 10, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, traceAFillTop);
      grad.addColorStop(1, traceAFillBot);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      historyA.forEach((v, idx) => {
        const x = (idx / (historyA.length - 1)) * (w - 10);
        const y = v * h;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = traceAColor;
      ctx.lineWidth = 2;
      ctx.globalAlpha = isDaemon ? 0.96 : 0.45;
      ctx.stroke();
      ctx.restore();

      if (isDaemon) {
        const tipX = w - 10;
        const tipY = historyA[historyA.length - 1] * h;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 6, 0, Math.PI * 2);
        ctx.fillStyle = traceAColor;
        ctx.globalAlpha = 0.28;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = traceAColor;
        ctx.globalAlpha = 1;
        ctx.fill();
      }

      ctx.restore();
      t += 1;
      if (!reduced) raf = window.requestAnimationFrame(draw);
    };

    draw();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [online, daemonRunning, theme, reducedMotion]);

  return (
    <section className="cockpit-panel scope-panel">
      <div className="scope-hud">
        <div className="scope-stat">
          <span className="kicker">DAEMON STATE</span>
          <strong className="mono">{daemonRunning ? daemonState || "RUNNING" : "STOPPED"}</strong>
        </div>
        <div className="scope-stat">
          <span className="kicker">UPTIME</span>
          <strong className="mono">{daemonRunning ? daemonUptime || "—" : "—"}</strong>
        </div>
        <div className="scope-stat">
          <span className="kicker">DAEMON PID</span>
          <strong className="mono">{daemonRunning && pid ? pid : "HALT"}</strong>
        </div>
      </div>
      <div className="scope-canvas-wrap">
        <canvas ref={canvasRef} className="scope-canvas" />
      </div>
    </section>
  );
}
