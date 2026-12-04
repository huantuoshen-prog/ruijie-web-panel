interface MechanicalSwitchProps {
  checked: boolean;
  busy?: boolean;
  onToggle: () => void;
}

export function MechanicalSwitch({ checked, busy = false, onToggle }: MechanicalSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={busy}
      className={`mech-switch ${checked ? "is-on" : "is-off"}`}
      onClick={onToggle}
      title={checked ? "点击停止守护进程" : "点击启动守护进程"}
    >
      <span className="mech-label mono">{checked ? "RUN" : "HALT"}</span>
      <span className="mech-thumb" aria-hidden="true">
        <i className="mech-grip" />
        <i className="mech-led" />
      </span>
    </button>
  );
}
