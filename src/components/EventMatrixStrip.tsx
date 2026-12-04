import { useState } from "react";
import type { LogLine } from "../lib/types";

function toneOf(level: string): "ok" | "warn" | "bad" | "step" | "info" {
  switch (level.toUpperCase()) {
    case "OK":
      return "ok";
    case "WARN":
      return "warn";
    case "ERROR":
      return "bad";
    case "STEP":
      return "step";
    default:
      return "info";
  }
}

export function EventMatrixStrip({ lines }: { lines: LogLine[] }) {
  const strip = lines.slice(-48);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const active = hoveredIdx !== null ? strip[hoveredIdx] : null;

  return (
    <div className="matrix-strip-wrap" onMouseLeave={() => setHoveredIdx(null)}>
      <div className="matrix-strip" role="img" aria-label="最近 48 条事件信号矩阵">
        {strip.map((line, i) => {
          const tone = toneOf(line.level);
          return (
            <button
              key={`${line.ts}-${i}`}
              type="button"
              className={`matrix-bar is-${tone} ${hoveredIdx === i ? "is-hovered" : ""}`}
              onMouseEnter={() => setHoveredIdx(i)}
              onFocus={() => setHoveredIdx(i)}
              aria-label={`${line.ts} ${line.level} ${line.msg}`}
            />
          );
        })}
      </div>
      {active && (
        <div className="matrix-tooltip" role="status">
          <div className="matrix-tooltip__meta">
            <span className={`lv-badge lv--${toneOf(active.level)}`}>{active.level}</span>
            <time className="mono">{active.ts.slice(11)}</time>
          </div>
          <p>{active.msg}</p>
        </div>
      )}
    </div>
  );
}
