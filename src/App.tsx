import {
  startTransition,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent
} from "react";
import { CommandPalette, type CommandItem } from "./components/CommandPalette";
import { CredentialPassCard } from "./components/CredentialPassCard";
import { DynamicIsland } from "./components/DynamicIsland";
import { EventMatrixStrip } from "./components/EventMatrixStrip";
import { GatewayCore } from "./components/GatewayCore";
import { HealthArcGauge } from "./components/HealthArcGauge";
import {
  IconCheck,
  IconCommand,
  IconCopy,
  IconCpu,
  IconEye,
  IconEyeOff,
  IconLock,
  IconMoon,
  IconPower,
  IconRefresh,
  IconShield,
  IconSignal,
  IconSliders,
  IconSun,
  IconTerminal,
  IconZap
} from "./components/Icons";
import { LockPortal } from "./components/LockPortal";
import { MechanicalSwitch } from "./components/MechanicalSwitch";
import { RouterBlueprintSvg } from "./components/RouterBlueprintSvg";
import { ScrambleText } from "./components/ScrambleText";
import { SpotlightCard } from "./components/SpotlightCard";
import { TelemetryScope } from "./components/TelemetryScope";
import { accountTypeLabel, logTone, operatorLabel } from "./lib/presenters";
import type { HealthDuration, LogLevel, ThemeMode, ThemePreset } from "./lib/types";
import { usePanel, type Panel } from "./lib/usePanel";

type Tab = "status" | "account" | "logs" | "system";

const TABS: Array<{ id: Tab; label: string; hint: string }> = [
  { id: "status", label: "状态", hint: "主控 [1]" },
  { id: "account", label: "账号", hint: "账号与代理 [2]" },
  { id: "logs", label: "日志", hint: "日志终端 [3]" },
  { id: "system", label: "系统", hint: "系统与外观 [4]" }
];

const DURATIONS: Array<{ value: HealthDuration; label: string }> = [
  { value: "1d", label: "1 天" },
  { value: "3d", label: "3 天" },
  { value: "7d", label: "7 天" },
  { value: "permanent", label: "永久" }
];

const LEVELS: Array<{ value: LogLevel; label: string }> = [
  { value: "", label: "全部" },
  { value: "OK", label: "成功" },
  { value: "INFO", label: "信息" },
  { value: "STEP", label: "步骤" },
  { value: "WARN", label: "警告" },
  { value: "ERROR", label: "错误" }
];

const HEALTH_TYPES: Array<{ value: string; label: string }> = [
  { value: "", label: "全部类型" },
  { value: "baseline", label: "基线采样" },
  { value: "auth_success", label: "认证成功" },
  { value: "auth_failed", label: "认证失败" },
  { value: "network_error", label: "网络异常" },
  { value: "state_transition", label: "状态跃迁" },
  { value: "daemon", label: "守护事件" },
  { value: "monitor", label: "监听开关" }
];

const THEME_PRESETS: Array<{ id: ThemeMode; name: string; sub: string; swatch: string[] }> = [
  {
    id: "auto",
    name: "自动切换",
    sub: "跟随系统深色 / 浅色外观自动切换",
    swatch: ["#050608", "#8a94a6", "#eceae4"]
  },
  {
    id: "dark",
    name: "深色模式",
    sub: "深邃磨砂黑底 · 护眼高对比",
    swatch: ["#050608", "#1c212b", "#f4f6f9"]
  },
  {
    id: "light",
    name: "浅色模式",
    sub: "明亮暖灰白底 · 清晰日间显示",
    swatch: ["#eceae4", "#f8f6f1", "#121210"]
  }
];

const THEME_KEY = "ruijie-panel.theme";
const MOTION_KEY = "ruijie-panel.reduced-motion";

function levelTone(level: string): "ok" | "warn" | "bad" | "step" | "info" {
  switch (logTone(level)) {
    case "positive":
      return "ok";
    case "warning":
      return "warn";
    case "error":
      return "bad";
    case "info":
      return level.toUpperCase() === "STEP" ? "step" : "info";
    default:
      return "info";
  }
}

function formatTime(value?: string | number): string {
  const epoch = Number(value);
  if (Number.isFinite(epoch) && epoch > 1e9) {
    return new Date(epoch * 1000).toLocaleString("zh-CN", { hour12: false });
  }
  return value ? String(value) : "—";
}

function StatusView({
  p,
  theme,
  reducedMotion,
  pulseNonce,
  onOpenLogs
}: {
  p: Panel;
  theme: ThemePreset;
  reducedMotion: boolean;
  pulseNonce: number;
  onOpenLogs: () => void;
}) {
  const s = p.status;
  const online = s?.online ?? null;
  const daemonRunning = Boolean(s?.daemon_running);
  const authenticating = p.busy === "auth-reauth" || p.busy === "auth-ensure";
  const stageClass = authenticating
    ? "is-auth"
    : online === true
      ? "is-ok"
      : daemonRunning
        ? "is-bad"
        : "is-off";

  const heroWord = authenticating
    ? "HANDSHAKE"
    : online === true
      ? "已联网"
      : online === false
        ? "未联网"
        : "状态未知";

  const heroSub = s?.stale
    ? "状态采样可能过期，点击核心可立即同步"
    : s?.observed_at
      ? `采集于 ${formatTime(s.observed_at)}`
      : daemonRunning
        ? "广科校园网链路实时监测中"
        : "守护进程未运行";

  const recent = useMemo(() => [...p.logs].slice(-4).reverse(), [p.logs]);

  return (
    <div className="cockpit-grid">
      <SpotlightCard className={`reactor-stage ${stageClass}`} delayMs={0}>
        <div className="reactor-hud-top">
          <div>
            <span className="kicker">
              GDSTVC // OPENWRT GATEWAY {s?.version ? `v${s.version}` : ""}
            </span>
            <h1 className="cockpit-display">
              <ScrambleText text={heroWord} reducedMotion={reducedMotion} />
            </h1>
            <p className="cockpit-sub">{heroSub}</p>
          </div>

          <div className="hud-chips">
            <span className="hud-chip mono">{s?.username || "未配置账号"}</span>
            <span className="hud-chip">{operatorLabel(s?.operator ?? "")}</span>
            <span className="hud-chip">{accountTypeLabel(s?.account_type ?? "")}</span>
          </div>
        </div>

        <GatewayCore
          online={online}
          daemonRunning={daemonRunning}
          authenticating={authenticating}
          pulseNonce={pulseNonce}
          lastAuth={s?.last_auth ?? ""}
          theme={theme}
          reducedMotion={reducedMotion}
          onRefreshClick={() => void p.refresh()}
        />

        <div className="reactor-dock-bottom">
          <div className="optical-chain" aria-label="连接链路">
            <div className={`opt-node ${daemonRunning ? "is-ok" : "is-off"}`}>
              <i />
              <span className="mono">OPENWRT</span>
            </div>
            <div
              className={`opt-wire ${daemonRunning ? (authenticating ? "is-auth" : "is-ok") : "is-off"}`}
            />
            <div
              className={`opt-node ${authenticating ? "is-auth" : online === true ? "is-ok" : "is-bad"}`}
            >
              <i />
              <span className="mono">EPORTAL</span>
            </div>
            <div className={`opt-wire ${online === true ? "is-ok" : "is-bad"}`} />
            <div className={`opt-node ${online === true ? "is-ok" : "is-bad"}`}>
              <i />
              <span className="mono">INTERNET</span>
            </div>
          </div>

          <div className="reactor-actuators">
            <button
              type="button"
              className="laser-btn"
              disabled={p.busy !== null}
              aria-busy={p.busy === "auth-reauth" || undefined}
              onClick={() => void p.authAction("reauth")}
            >
              <IconZap />
              <span>{p.busy === "auth-reauth" ? "认证中..." : "重新认证"}</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              disabled={p.busy !== null}
              aria-busy={p.busy === "auth-logout" || undefined}
              onClick={() => void p.authAction("logout")}
            >
              <IconPower />
              <span>下线</span>
            </button>
          </div>
        </div>
      </SpotlightCard>

      <div className="telemetry-stack">
        <TelemetryScope
          online={online}
          daemonRunning={daemonRunning}
          daemonUptime={s?.daemon_uptime ?? "—"}
          daemonState={s?.daemon_state ?? ""}
          pid={s?.daemon_pid ?? ""}
          pulseNonce={pulseNonce}
          theme={theme}
          reducedMotion={reducedMotion}
        />

        <div className="rack-pair">
          <SpotlightCard className="cockpit-panel rack-card" delayMs={60}>
            <header className="rack-head">
              <div>
                <span className="kicker">01 // DAEMON</span>
                <h3>守护进程</h3>
              </div>
              <MechanicalSwitch
                checked={daemonRunning}
                busy={p.busy !== null}
                onToggle={() => void p.daemon(daemonRunning ? "stop" : "start")}
              />
            </header>

            <dl className="mini-kv">
              <div>
                <dt>上次认证</dt>
                <dd className="mono">{s?.last_auth || "—"}</dd>
              </div>
              <div>
                <dt>主脚本</dt>
                <dd className="mono">{s?.version ? `v${s.version}` : "—"}</dd>
              </div>
            </dl>

            <div className="rack-actions">
              {daemonRunning ? (
                <button
                  type="button"
                  className="btn btn--full"
                  disabled={p.busy !== null}
                  onClick={() => void p.daemon("restart")}
                >
                  <IconRefresh /> 重启
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn--primary btn--full"
                  disabled={p.busy !== null}
                  onClick={() => void p.daemon("start")}
                >
                  <IconPower /> 启动
                </button>
              )}
            </div>
          </SpotlightCard>

          <SpotlightCard className="cockpit-panel rack-card" delayMs={100}>
            <header className="rack-head">
              <div>
                <span className="kicker">02 // SENTINEL</span>
                <h3>健康监听</h3>
              </div>
              <span className={`led-pill mono ${p.health?.collector_active ? "is-ok" : "is-off"}`}>
                <i />
                {p.health?.collector_active ? "运行中" : "未运行"}
              </span>
            </header>

            {p.health?.supported === false ? (
              <p className="muted small">
                {p.health.message || "主脚本版本过低，升级后可用。"}
              </p>
            ) : (
              <>
                <div className="sentinel-row">
                  <HealthArcGauge health={p.health} />
                  <div className="sentinel-right">
                    <dl className="mini-kv">
                      <div>
                        <dt>采样间隔</dt>
                        <dd className="mono">
                          {p.health?.baseline_interval ? `${p.health.baseline_interval}s` : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt>最近事件</dt>
                        <dd className="mono">{p.health?.last_event_at?.slice(11) || "—"}</dd>
                      </div>
                    </dl>
                    <div className="seg-group seg-group--sm" role="group" aria-label="开启时长">
                      {DURATIONS.map((d) => (
                        <button
                          key={d.value}
                          type="button"
                          className={
                            d.value === "permanent" &&
                            p.health?.enabled &&
                            p.health.mode === "permanent"
                              ? "is-on"
                              : ""
                          }
                          disabled={p.busy !== null}
                          onClick={() => void p.healthAction("enable", d.value)}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                    {p.health?.enabled ? (
                      <button
                        type="button"
                        className="link-btn mono"
                        disabled={p.busy !== null}
                        onClick={() => void p.healthAction("disable")}
                      >
                        关闭
                      </button>
                    ) : null}
                  </div>
                </div>
              </>
            )}
          </SpotlightCard>
        </div>

        <SpotlightCard className="cockpit-panel events-panel" delayMs={140}>
          <header className="rack-head rack-head--wrap">
            <div>
              <span className="kicker">03 // RECENT EVENTS</span>
              <h3>最近事件</h3>
            </div>
            <div className="events-aside">
              <EventMatrixStrip lines={p.logs} />
              <button type="button" className="link-btn mono" onClick={onOpenLogs}>
                全部日志 →
              </button>
            </div>
          </header>

          <div className="log-console log-console--compact">
            {recent.length ? (
              recent.map((line, i) => (
                <div key={`${line.ts}-${i}`} className={`log-row is-${levelTone(line.level)}`}>
                  <time className="mono">{line.ts}</time>
                  <span className={`lv-badge lv--${levelTone(line.level)}`}>
                    {line.level || "-"}
                  </span>
                  <div className="log-msg">
                    <span>{line.msg}</span>
                    {line.details ? <small className="mono">{line.details}</small> : null}
                  </div>
                </div>
              ))
            ) : (
              <p className="empty-log">暂无日志。</p>
            )}
          </div>
        </SpotlightCard>
      </div>
    </div>
  );
}

function AccountView({ p }: { p: Panel }) {
  const [showPwd, setShowPwd] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void p.saveAccount();
  };

  const submitProxy = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void p.saveSettings();
  };

  return (
    <div className="vault-grid">
      <SpotlightCard className="cockpit-panel vault-showcase" delayMs={0}>
        <header className="rack-head">
          <div>
            <span className="kicker">IDENTITY // 校园网凭据卡</span>
            <h3>{accountTypeLabel(p.account.accountType)}</h3>
          </div>
        </header>

        <CredentialPassCard
          username={p.account.username}
          operator={p.account.operator}
          accountType={p.account.accountType}
          online={p.status?.online ?? null}
        />

        <div className="tunnel-banner">
          <div className="tunnel-node mono">OPENWRT</div>
          <span className="tunnel-line" />
          <div className="tunnel-node is-mid mono">
            {p.settings.proxyUrl ? "PROXY TUNNEL" : "DIRECT GATEWAY"}
          </div>
          <span className="tunnel-line" />
          <div className="tunnel-node mono">EPORTAL</div>
        </div>
      </SpotlightCard>

      <div className="vault-forms">
        <SpotlightCard className="cockpit-panel" delayMs={60}>
          <header className="rack-head">
            <div>
              <span className="kicker">01 // CREDENTIALS</span>
              <h3>校园网账号</h3>
            </div>
            {p.accountDirty ? <span className="dirty-pill mono">有未保存的修改</span> : null}
          </header>

          <form className="form-grid" onSubmit={submit}>
            <label className="field">
              <span>用户名</span>
              <input
                name="username"
                className="mono"
                autoComplete="username"
                value={p.account.username}
                onChange={(e) => p.editAccount({ username: e.target.value })}
              />
            </label>

            <label className="field">
              <span>密码</span>
              <div className="pwd-wrap">
                <input
                  name="password"
                  type={showPwd ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder={p.accountRevision ? "不修改请留空" : ""}
                  value={p.account.password}
                  onChange={(e) => p.editAccount({ password: e.target.value })}
                />
                <button
                  type="button"
                  className="pwd-eye"
                  aria-label={showPwd ? "隐藏密码" : "显示密码"}
                  onClick={() => setShowPwd((v) => !v)}
                >
                  {showPwd ? <IconEyeOff /> : <IconEye />}
                </button>
              </div>
            </label>

            {p.account.accountType === "teacher" ? (
              <p className="muted small">
                运营商：{operatorLabel(p.account.operator)}（教师账号由核心配置决定）
              </p>
            ) : (
              <div className="field">
                <span>运营商</span>
                <div className="seg-group">
                  {[
                    ["DianXin", "校园电信"],
                    ["LianTong", "校园联通"]
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      className={p.account.operator === val ? "is-on" : ""}
                      onClick={() => p.editAccount({ operator: val })}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="muted small">账号类型：{accountTypeLabel(p.account.accountType)}</p>

            <button
              type="submit"
              className="btn btn--primary"
              disabled={p.busy !== null}
              aria-busy={p.busy === "account" || undefined}
            >
              <IconShield /> 保存账号配置
            </button>
          </form>
        </SpotlightCard>

        <SpotlightCard className="cockpit-panel" delayMs={120}>
          <header className="rack-head">
            <div>
              <span className="kicker">02 // PROXY</span>
              <h3>代理</h3>
            </div>
            {p.settingsDirty ? <span className="dirty-pill mono">未保存</span> : null}
          </header>

          <form className="form-grid" onSubmit={submitProxy}>
            <label className="field">
              <span>HTTP 代理</span>
              <input
                name="proxyUrl"
                className="mono"
                placeholder="http://host:port"
                value={p.settings.proxyUrl}
                onChange={(e) => p.editSettings({ proxyUrl: e.target.value })}
              />
            </label>

            <label className="field">
              <span>HTTPS 代理</span>
              <input
                name="proxyUrlHttps"
                className="mono"
                placeholder="留空则同 HTTP"
                value={p.settings.proxyUrlHttps}
                onChange={(e) => p.editSettings({ proxyUrlHttps: e.target.value })}
              />
            </label>

            <p className="muted small">认证请求通过这里转发。一般不需要设置。</p>

            <button
              type="submit"
              className="btn"
              disabled={p.busy !== null}
              aria-busy={p.busy === "settings" || undefined}
            >
              保存代理
            </button>
          </form>
        </SpotlightCard>
      </div>
    </div>
  );
}

function LogsView({ p }: { p: Panel }) {
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...p.logs]
      .reverse()
      .filter((l) => (!q ? true : l.msg.toLowerCase().includes(q) || l.ts.includes(q)));
  }, [p.logs, search]);

  const copyAll = () => {
    const text = lines.map((l) => `[${l.ts}] [${l.level}] ${l.msg}`).join("\n");
    void navigator.clipboard?.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <SpotlightCard className="cockpit-panel stream-panel" delayMs={0}>
      <header className="rack-head rack-head--wrap">
        <div>
          <span className="kicker">TELEMETRY LOGS</span>
          <h3>{p.logSource === "health" ? "健康日志" : "认证日志"}</h3>
        </div>
        <div className="events-aside">
          <EventMatrixStrip lines={p.logs} />
          <span className="muted mono small">
            {p.logs.length} / {p.logTotal} 条
          </span>
        </div>
      </header>

      <div className="log-toolbar">
        <div className="seg-group" role="group" aria-label="日志来源">
          <button
            type="button"
            className={p.logSource === "daemon" ? "is-on" : ""}
            onClick={() => p.setLogSource("daemon")}
          >
            认证日志
          </button>
          <button
            type="button"
            className={p.logSource === "health" ? "is-on" : ""}
            onClick={() => p.setLogSource("health")}
          >
            健康日志
          </button>
        </div>

        <select
          aria-label="级别"
          value={p.logLevel}
          onChange={(e) => p.setLogLevel(e.target.value as LogLevel)}
        >
          {LEVELS.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>

        {p.logSource === "health" ? (
          <select
            aria-label="类型"
            value={p.healthLogType}
            onChange={(e) => p.setHealthLogType(e.target.value)}
          >
            {HEALTH_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        ) : null}

        <select
          aria-label="条数"
          value={p.logLimit}
          onChange={(e) => p.setLogLimit(Number(e.target.value))}
        >
          {[100, 200, 500].map((n) => (
            <option key={n} value={n}>
              最近 {n} 条
            </option>
          ))}
        </select>

        <input
          type="search"
          className="log-search"
          placeholder="检索时间、事件、关键字..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <label className="check-pill">
          <input
            type="checkbox"
            checked={p.autoRefreshLogs}
            onChange={(e) => p.setAutoRefreshLogs(e.target.checked)}
          />
          <span>自动刷新</span>
        </label>

        <button type="button" className="btn" onClick={copyAll}>
          {copied ? <IconCheck /> : <IconCopy />}
          <span>{copied ? "已复制" : "复制"}</span>
        </button>

        <button
          type="button"
          className="btn"
          disabled={p.logsLoading}
          aria-busy={p.logsLoading || undefined}
          onClick={() => void p.refreshLogs()}
        >
          <IconRefresh /> 刷新
        </button>
      </div>

      <div className="log-console log-console--tall">
        {lines.length ? (
          lines.map((line, i) => (
            <div key={`${line.ts}-${i}`} className={`log-row is-${levelTone(line.level)}`}>
              <time className="mono">{line.ts}</time>
              <span className={`lv-badge lv--${levelTone(line.level)}`}>{line.level || "-"}</span>
              <div className="log-msg">
                <span>{line.msg}</span>
                {line.details ? <small className="mono">{line.details}</small> : null}
              </div>
            </div>
          ))
        ) : (
          <p className="empty-log">没有符合条件的日志。</p>
        )}
      </div>
    </SpotlightCard>
  );
}

function SystemView({
  p,
  themeMode,
  setThemeMode,
  reducedMotion,
  setReducedMotion
}: {
  p: Panel;
  themeMode: ThemeMode;
  setThemeMode: (t: ThemeMode) => void;
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
}) {
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const r = p.runtime;
  const yes = (v?: boolean) => (v === undefined ? "—" : v ? "有" : "无");

  const copyPath = (val?: string) => {
    if (!val) return;
    void navigator.clipboard?.writeText(val);
    setCopiedPath(val);
    window.setTimeout(() => setCopiedPath(null), 1500);
  };

  const paths: Array<[string, string | undefined]> = [
    ["脚本目录", r?.script_dir],
    ["配置文件", r?.config_file],
    ["守护日志", r?.daemon_logfile],
    ["健康日志", r?.health_logfile],
    ["面板目录", r?.panel_web_root]
  ];

  return (
    <div className="core-grid">
      <SpotlightCard className="cockpit-panel core-full" delayMs={0}>
        <header className="rack-head rack-head--wrap">
          <div>
            <span className="kicker">RUNTIME ENVIRONMENT</span>
            <h3>运行环境</h3>
          </div>
          {r?.platform ? (
            <span className="led-pill mono is-ok">
              <i />
              <IconCpu /> {r.platform.toUpperCase()}
            </span>
          ) : null}
        </header>

        <RouterBlueprintSvg version={p.status?.version || "4.x"} />

        {r?.supported === false ? (
          <p className="muted small">{r.message || "主脚本版本过低，升级后可用。"}</p>
        ) : (
          <div className="spec-grid spec-grid--4">
            <div className="spec-box">
              <span>平台</span>
              <strong className="mono">{r?.platform || "—"}</strong>
            </div>
            <div className="spec-box">
              <span>内核</span>
              <strong className="mono">{r?.kernel || "—"}</strong>
            </div>
            <div className="spec-box">
              <span>架构 / Shell</span>
              <strong className="mono">
                {r?.arch || "—"} / {r?.shell || "—"}
              </strong>
            </div>
            <div className="spec-box">
              <span>BusyBox / curl / procd</span>
              <strong className="mono">
                {r ? `${yes(r.busybox_present)} / ${yes(r.curl_present)} / ${yes(r.procd_present)}` : "—"}
              </strong>
            </div>
          </div>
        )}
      </SpotlightCard>

      <SpotlightCard className="cockpit-panel" delayMs={60}>
        <header className="rack-head">
          <div>
            <span className="kicker">FILESYSTEM</span>
            <h3>文件路径</h3>
          </div>
        </header>

        <div className="path-list">
          {paths.map(([label, path]) => (
            <div key={label} className="path-row">
              <span className="path-label">{label}</span>
              <code className="mono">{path || "—"}</code>
              <button
                type="button"
                className="icon-btn"
                aria-label={`复制 ${label}`}
                disabled={!path}
                onClick={() => copyPath(path)}
              >
                {copiedPath && copiedPath === path ? <IconCheck /> : <IconCopy />}
              </button>
            </div>
          ))}
        </div>
      </SpotlightCard>

      <SpotlightCard className="cockpit-panel" delayMs={120}>
        <header className="rack-head rack-head--wrap">
          <div>
            <span className="kicker">APPEARANCE</span>
            <h3>主题切换</h3>
          </div>
          <div className="rack-actions">
            <button
              type="button"
              className="btn"
              onClick={() => setReducedMotion(!reducedMotion)}
            >
              {reducedMotion ? "动效：精简" : "动效：60fps"}
            </button>
            <button
              type="button"
              className="btn"
              disabled={p.busy === "logout"}
              onClick={() => void p.logout()}
            >
              <IconLock /> 退出面板
            </button>
          </div>
        </header>

        <div className="theme-stack">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`theme-card ${themeMode === preset.id ? "is-selected" : ""}`}
              onClick={() => setThemeMode(preset.id)}
            >
              <div className="theme-swatches" aria-hidden="true">
                {preset.swatch.map((hex) => (
                  <span key={hex} style={{ background: hex }} />
                ))}
              </div>
              <div className="theme-info">
                <strong className="mono">{preset.name}</strong>
                <span>{preset.sub}</span>
              </div>
            </button>
          ))}
        </div>
      </SpotlightCard>
    </div>
  );
}

function App() {
  const p = usePanel();
  const [tab, setTab] = useState<Tab>("status");
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "dark" || saved === "light" || saved === "auto" ? saved : "auto";
  });
  const [systemTheme, setSystemTheme] = useState<ThemePreset>(() =>
    window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark"
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(
    () => localStorage.getItem(MOTION_KEY) === "1"
  );
  const [cmdOpen, setCmdOpen] = useState(false);
  const [pulseNonce, setPulseNonce] = useState(0);

  const resolvedTheme: ThemePreset = themeMode === "auto" ? systemTheme : themeMode;

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: light)");
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? "light" : "dark");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    localStorage.setItem(THEME_KEY, themeMode);
  }, [resolvedTheme, themeMode]);

  useEffect(() => {
    localStorage.setItem(MOTION_KEY, reducedMotion ? "1" : "0");
  }, [reducedMotion]);

  const { notice, setNotice } = p;
  useEffect(() => {
    if (!notice || notice.tone === "error") return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice, setNotice]);

  // Pulse optical core when status refreshes or auth finishes
  useEffect(() => {
    if (p.status?.observed_at) {
      setPulseNonce((n) => n + 1);
    }
  }, [p.status?.observed_at, p.status?.online]);

  const railNavRef = useRef<HTMLElement>(null);
  const railBtnRefs = useRef<Record<Tab, HTMLButtonElement | null>>({
    status: null,
    account: null,
    logs: null,
    system: null
  });
  const [glider, setGlider] = useState<{ top: number; height: number }>({ top: 0, height: 48 });

  useLayoutEffect(() => {
    const syncGlider = () => {
      const btn = railBtnRefs.current[tab];
      if (!btn) return;
      setGlider({ top: btn.offsetTop, height: btn.offsetHeight });
    };
    syncGlider();
    window.addEventListener("resize", syncGlider);
    return () => window.removeEventListener("resize", syncGlider);
  }, [tab, p.authPhase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        cmdOpen ||
        p.authPhase !== "authenticated"
      ) {
        return;
      }
      if (e.key === "1") startTransition(() => setTab("status"));
      else if (e.key === "2") startTransition(() => setTab("account"));
      else if (e.key === "3") startTransition(() => setTab("logs"));
      else if (e.key === "4") startTransition(() => setTab("system"));
      else if (e.key.toLowerCase() === "r") void p.refresh();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cmdOpen, p]);

  const cycleThemeMode = () => {
    const order: ThemeMode[] = ["auto", "dark", "light"];
    setThemeMode((prev) => order[(order.indexOf(prev) + 1) % order.length]);
  };

  const commandItems = useMemo<CommandItem[]>(
    () => [
      {
        id: "reauth",
        group: "AUTH",
        label: "执行锐捷重新认证",
        run: () => {
          setTab("status");
          void p.authAction("reauth");
        }
      },
      {
        id: "refresh",
        group: "SYNC",
        label: "刷新控制台状态",
        hint: "R",
        run: () => void p.refresh()
      },
      {
        id: "daemon-restart",
        group: "DAEMON",
        label: "重启守护进程",
        run: () => void p.daemon("restart")
      },
      {
        id: "tab-status",
        group: "NAV",
        label: "切换到 状态",
        hint: "1",
        run: () => setTab("status")
      },
      {
        id: "tab-account",
        group: "NAV",
        label: "切换到 账号",
        hint: "2",
        run: () => setTab("account")
      },
      {
        id: "tab-logs",
        group: "NAV",
        label: "切换到 日志",
        hint: "3",
        run: () => setTab("logs")
      },
      {
        id: "tab-system",
        group: "NAV",
        label: "切换到 系统",
        hint: "4",
        run: () => setTab("system")
      },
      {
        id: "theme-auto",
        group: "THEME",
        label: "主题切换：自动（跟随系统）",
        run: () => setThemeMode("auto")
      },
      {
        id: "theme-dark",
        group: "THEME",
        label: "主题切换：深色模式",
        run: () => setThemeMode("dark")
      },
      {
        id: "theme-light",
        group: "THEME",
        label: "主题切换：浅色模式",
        run: () => setThemeMode("light")
      },
      {
        id: "logout",
        group: "SYSTEM",
        label: "退出面板",
        run: () => void p.logout()
      }
    ],
    [p]
  );

  if (p.authPhase === "checking") {
    return (
      <main className="lock-portal-overlay is-open">
        <p className="muted">正在连接路由器…</p>
      </main>
    );
  }

  if (p.authPhase === "unauthenticated") {
    return (
      <LockPortal
        busy={p.busy === "login"}
        error={p.loginError}
        theme={resolvedTheme}
        onUnlock={p.login}
      />
    );
  }

  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className={`spatial-shell ${reducedMotion ? "is-reduced" : ""}`}>
      <aside className="instrument-rail" aria-label="页面导航">
        <nav ref={railNavRef} className="rail-nav" aria-label="页面">
          <span
            className="rail-glider"
            style={{
              transform: `translateY(${glider.top}px)`,
              height: `${glider.height}px`
            }}
            aria-hidden="true"
          />
          {TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                railBtnRefs.current[t.id] = el;
              }}
              type="button"
              className={`rail-btn ${tab === t.id ? "is-active" : ""}`}
              aria-current={tab === t.id ? "page" : undefined}
              onClick={() => startTransition(() => setTab(t.id))}
              title={t.hint}
            >
              {t.id === "status" && <IconSignal />}
              {t.id === "account" && <IconShield />}
              {t.id === "logs" && <IconTerminal />}
              {t.id === "system" && <IconSliders />}
              <span className="rail-label">{t.label}</span>
            </button>
          ))}
        </nav>

        <div className="rail-utils">
          <button
            type="button"
            className="rail-util-btn"
            onClick={() => setCmdOpen(true)}
            title="快捷指令面板 (Ctrl+K)"
            aria-label="快捷指令面板"
          >
            <IconCommand />
          </button>
          <button
            type="button"
            className="rail-util-btn"
            onClick={cycleThemeMode}
            title={`主题切换：${themeMode === "auto" ? "自动（跟随系统）" : themeMode === "dark" ? "深色模式" : "浅色模式"}`}
            aria-label="主题切换"
          >
            {resolvedTheme === "light" ? <IconMoon /> : <IconSun />}
          </button>
          <button
            type="button"
            className="rail-util-btn"
            onClick={() => void p.logout()}
            title="退出面板"
            aria-label="退出面板"
          >
            <IconLock />
          </button>
        </div>
      </aside>

      <main className="cockpit-main">
        <h2 className="sr-only">{current.label}</h2>
        <div key={tab} className="view-stage">
          {tab === "status" && (
            <StatusView
              p={p}
              theme={resolvedTheme}
              reducedMotion={reducedMotion}
              pulseNonce={pulseNonce}
              onOpenLogs={() => startTransition(() => setTab("logs"))}
            />
          )}
          {tab === "account" && <AccountView p={p} />}
          {tab === "logs" && <LogsView p={p} />}
          {tab === "system" && (
            <SystemView
              p={p}
              themeMode={themeMode}
              setThemeMode={setThemeMode}
              reducedMotion={reducedMotion}
              setReducedMotion={setReducedMotion}
            />
          )}
        </div>
      </main>

      <DynamicIsland
        username={p.status?.username ?? ""}
        operatorLabel={operatorLabel(p.status?.operator ?? "")}
        online={p.status?.online ?? null}
        busy={p.busy}
        refreshing={p.refreshing}
        notice={p.notice}
        onClearNotice={() => setNotice(null)}
        onRefresh={() => void p.refresh()}
      />

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} items={commandItems} />
    </div>
  );
}

export default App;
