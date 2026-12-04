export function RouterBlueprintSvg({ version }: { version: string }) {
  return (
    <div className="blueprint-wrap">
      <svg viewBox="0 0 640 210" className="blueprint-svg" aria-label="OpenWrt 路由器内核拓扑图">
        {/* PCB border */}
        <rect x="12" y="12" width="616" height="186" rx="14" className="bp-board" />

        {/* Animated signal traces */}
        <path d="M 140 65 H 250 V 105 H 275" className="bp-trace is-anim" />
        <path d="M 140 145 H 250 V 105 H 275" className="bp-trace is-anim" />
        <path d="M 365 105 H 395 V 65 H 500" className="bp-trace is-anim" />
        <path d="M 365 105 H 395 V 145 H 500" className="bp-trace is-anim" />

        {/* Left Peripheral Nodes */}
        <g transform="translate(36, 40)">
          <rect width="104" height="50" rx="8" className="bp-node" />
          <text x="52" y="22" textAnchor="middle" className="bp-title">PROCD</text>
          <text x="52" y="38" textAnchor="middle" className="bp-sub">INIT WATCHDOG</text>
        </g>

        <g transform="translate(36, 120)">
          <rect width="104" height="50" rx="8" className="bp-node" />
          <text x="52" y="22" textAnchor="middle" className="bp-title">BUSYBOX</text>
          <text x="52" y="38" textAnchor="middle" className="bp-sub">ASH SHELL RUNTIME</text>
        </g>

        {/* Central SoC Die */}
        <g transform="translate(275, 55)">
          <rect width="90" height="100" rx="12" className="bp-soc" />
          <rect x="12" y="12" width="66" height="76" rx="7" className="bp-die" />
          <text x="45" y="46" textAnchor="middle" className="bp-soc-title">ARMv8</text>
          <text x="45" y="64" textAnchor="middle" className="bp-soc-sub">RUIJIE v{version}</text>
        </g>

        {/* Right Peripheral Nodes */}
        <g transform="translate(500, 40)">
          <rect width="104" height="50" rx="8" className="bp-node" />
          <text x="52" y="22" textAnchor="middle" className="bp-title">CURL / TLS</text>
          <text x="52" y="38" textAnchor="middle" className="bp-sub">EPORTAL ENGINE</text>
        </g>

        <g transform="translate(500, 120)">
          <rect width="104" height="50" rx="8" className="bp-node" />
          <text x="52" y="22" textAnchor="middle" className="bp-title">COLLECTOR</text>
          <text x="52" y="38" textAnchor="middle" className="bp-sub">900s TELEMETRY</text>
        </g>
      </svg>
    </div>
  );
}
