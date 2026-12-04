import type { Notice } from "../lib/usePanel";
import { IconRefresh } from "./Icons";

interface DynamicIslandProps {
  username: string;
  operatorLabel: string;
  online: boolean | null;
  busy: string | null;
  refreshing: boolean;
  notice: Notice | null;
  onClearNotice: () => void;
  onRefresh: () => void;
}

export function DynamicIsland({
  username,
  operatorLabel,
  online,
  busy,
  refreshing,
  notice,
  onClearNotice,
  onRefresh
}: DynamicIslandProps) {
  const isAuthBusy = busy === "auth-reauth" || busy === "auth-ensure";

  return (
    <div className="island-anchor">
      <div
        className={`dynamic-island ${
          isAuthBusy
            ? "is-auth"
            : notice
              ? `is-notice is-${notice.tone} ${notice.tone === "error" ? "notice--error" : ""}`
              : ""
        }`}
        role="status"
      >
        {isAuthBusy ? (
          <div className="island-handshake">
            <span className="island-pulse" aria-hidden="true" />
            <span className="mono">正在执行锐捷认证握手...</span>
          </div>
        ) : notice ? (
          <div className={`island-notice ${notice.tone === "error" ? "error" : ""}`}>
            <span
              className={`island-dot ${
                notice.tone === "error"
                  ? "is-error"
                  : notice.tone === "warning"
                    ? "is-warn"
                    : notice.tone === "info"
                      ? "is-info"
                      : ""
              }`}
              aria-hidden="true"
            />
            <span className="island-msg">{notice.message}</span>
            <button type="button" className="island-close" onClick={onClearNotice} aria-label="关闭提示">
              ×
            </button>
          </div>
        ) : (
          <div className="island-idle">
            <span className={`island-dot ${online ? "is-ok" : "is-bad"}`} aria-hidden="true" />
            <span className="mono island-id">{username || "未配置"}</span>
            <span className="island-sep">·</span>
            <span className="island-op">{operatorLabel}</span>
            <span className="island-sep">·</span>
            <span className="mono island-rtt">
              {online === true ? "ONLINE" : online === false ? "OFFLINE" : "UNKNOWN"}
            </span>
          </div>
        )}

        <button
          type="button"
          className="island-trigger mono"
          disabled={refreshing}
          onClick={onRefresh}
          aria-label="刷新状态"
        >
          <IconRefresh className={refreshing ? "spin" : ""} />
          <span>{refreshing ? "刷新中" : "刷新"}</span>
        </button>
      </div>
    </div>
  );
}
