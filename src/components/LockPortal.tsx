import { useState, type FormEvent } from "react";
import type { ThemePreset } from "../lib/types";
import { GatewayCore } from "./GatewayCore";
import { IconLock } from "./Icons";

interface LockPortalProps {
  busy: boolean;
  error: string;
  theme: ThemePreset;
  onUnlock: (password: string) => Promise<boolean>;
}

export function LockPortal({ busy, error, theme, onUnlock }: LockPortalProps) {
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (await onUnlock(password)) {
      setPassword("");
    }
  };

  const filledSegments = Math.min(12, password.length);

  return (
    <main className="lock-portal-overlay is-open">
      <div className="lock-bg-reactor" aria-hidden="true">
        <GatewayCore
          online={true}
          daemonRunning={true}
          authenticating={false}
          pulseNonce={0}
          lastAuth=""
          theme={theme}
          reducedMotion={false}
          interactive={false}
        />
      </div>

      <form className="lock-vault" onSubmit={(e) => void handleSubmit(e)}>
        <div className="lock-vault__head">
          <div className="brand">
            <span className="brand__beacon is-live" aria-hidden="true" />
            <strong className="mono">RUIJIE</strong>
            <span className="brand__sub">校园网认证</span>
          </div>
          <span className="lock-pill mono">
            <IconLock /> LOCKED
          </span>
        </div>

        <div className="passkey-ring" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className={`passkey-seg ${i < filledSegments ? "is-lit" : ""}`} />
          ))}
        </div>

        <h1>输入面板密码</h1>
        <p className="muted small">路由器本地面板，登录状态保留 30 天。</p>

        <label className="field">
          <span>密码</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error ? (
          <p className="error-msg" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          className="btn btn--primary btn--lg"
          disabled={!password || busy}
          aria-busy={busy || undefined}
        >
          登录
        </button>
      </form>
    </main>
  );
}
