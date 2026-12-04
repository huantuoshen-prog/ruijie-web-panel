import type { HealthStatusResponse } from "../lib/types";

function formatShortRemain(health: HealthStatusResponse | null): { main: string; sub: string } {
  if (!health) return { main: "—", sub: "加载中" };
  if (health.supported === false) return { main: "N/A", sub: "主脚本不支持" };
  if (!health.enabled) return { main: "OFF", sub: "未开启" };
  if (health.mode === "permanent" || health.remaining_seconds === null || health.remaining_seconds === undefined) {
    return { main: "∞", sub: "永久开启" };
  }
  const sec = health.remaining_seconds;
  if (sec <= 0) return { main: "0m", sub: "已到期" };
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return { main: `${days}d ${hours}h`, sub: `剩余 ${Math.ceil(sec / 86400)} 天` };
  if (hours > 0) return { main: `${hours}h ${mins}m`, sub: `剩余 ${Math.ceil(sec / 3600)} 小时` };
  if (sec >= 60) return { main: `${Math.ceil(sec / 60)}m`, sub: `剩余 ${Math.ceil(sec / 60)} 分钟` };
  return { main: `${sec}s`, sub: `剩余 ${sec} 秒` };
}

export function HealthArcGauge({ health }: { health: HealthStatusResponse | null }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const arcLen = circumference * 0.75;

  let ratio = 0;
  if (health && health.supported !== false && health.enabled) {
    if (health.mode === "permanent") {
      ratio = 1;
    } else if (typeof health.remaining_seconds === "number") {
      ratio = Math.min(1, Math.max(0.08, health.remaining_seconds / (7 * 86400)));
    } else {
      ratio = 0.72;
    }
  }

  const dashOffset = arcLen * (1 - ratio);
  const angleDeg = -225 + ratio * 270;
  const angleRad = (angleDeg * Math.PI) / 180;
  const dotX = 56 + radius * Math.cos(angleRad);
  const dotY = 56 + radius * Math.sin(angleRad);

  const label = formatShortRemain(health);

  return (
    <div className="arc-gauge" aria-label={`健康监听 ${label.sub}`}>
      <svg viewBox="0 0 112 112" className="arc-gauge__svg">
        <defs>
          <linearGradient id="healthArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--ok)" />
          </linearGradient>
        </defs>
        <circle
          cx="56"
          cy="56"
          r={radius}
          fill="none"
          stroke="var(--line-strong)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${arcLen} ${circumference}`}
          transform="rotate(135 56 56)"
        />
        {health?.enabled && (
          <circle
            cx="56"
            cy="56"
            r={radius}
            fill="none"
            stroke="url(#healthArcGrad)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${arcLen} ${circumference}`}
            strokeDashoffset={dashOffset}
            transform="rotate(135 56 56)"
            className="arc-gauge__fill"
          />
        )}
        {health?.enabled && (
          <circle cx={dotX} cy={dotY} r="4.2" fill="var(--ok)" className="arc-gauge__dot" />
        )}
      </svg>
      <div className="arc-gauge__center">
        <strong className="mono">{label.main}</strong>
        <span>{label.sub}</span>
      </div>
    </div>
  );
}
