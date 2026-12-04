import { useMemo, useRef, useState } from "react";

interface CredentialPassCardProps {
  username: string;
  operator: string;
  accountType: string;
  online: boolean | null;
}

export function CredentialPassCard({
  username,
  operator,
  accountType,
  online
}: CredentialPassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const opLabel = operator === "LianTong" ? "校园联通 · UNICOM" : "校园电信 · TELECOM";
  const typeLabel = accountType === "teacher" ? "FACULTY // 教工通道" : "STUDENT // 学生通道";

  // Deterministic barcode pattern from username
  const bars = useMemo(() => {
    const src = username || "2023000000";
    const arr: number[] = [];
    for (let i = 0; i < 28; i++) {
      const ch = src.charCodeAt(i % src.length);
      arr.push(((ch + i * 7) % 4) + 1);
    }
    return arr;
  }, [username]);

  return (
    <div
      ref={cardRef}
      className={`metal-card ${operator === "LianTong" ? "is-unicom" : "is-telecom"}`}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        ["--gx" as string]: `${tilt.gx}%`,
        ["--gy" as string]: `${tilt.gy}%`
      }}
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        setTilt({
          rx: (0.5 - py) * 12,
          ry: (px - 0.5) * 14,
          gx: Math.round(px * 100),
          gy: Math.round(py * 100)
        });
      }}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
    >
      <div className="metal-card__foil" aria-hidden="true" />
      <div className="metal-card__top">
        <div className="sim-chip" aria-hidden="true">
          <svg width="36" height="26" viewBox="0 0 36 26" fill="none">
            <rect x="1" y="1" width="34" height="24" rx="5" stroke="currentColor" strokeWidth="1.2" />
            <path d="M12 1v24M24 1v24M1 9h11M24 9h11M1 17h11M24 17h11" stroke="currentColor" strokeWidth="1" opacity="0.65" />
          </svg>
        </div>
        <div className="metal-card__meta">
          <span className="mono">GDSTVC · EPORTAL</span>
          <span className={`led-pill mono ${online ? "is-ok" : "is-off"}`}>
            <i />
            {online ? "ACTIVE" : "STANDBY"}
          </span>
        </div>
      </div>

      <div className="metal-card__mid">
        <span className="kicker">SUBSCRIBER IDENTITY</span>
        <strong className="mono metal-card__id">{username || "未填写账号"}</strong>
      </div>

      <div className="metal-card__barcode" aria-hidden="true">
        {bars.map((w, idx) => (
          <span key={idx} style={{ width: `${w * 1.5}px` }} />
        ))}
      </div>

      <div className="metal-card__foot">
        <span>{opLabel}</span>
        <span className="mono">{typeLabel}</span>
      </div>
    </div>
  );
}
