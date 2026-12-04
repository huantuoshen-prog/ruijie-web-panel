import { useEffect, useMemo, useRef } from "react";
import type { ThemePreset } from "../lib/types";

interface GatewayCoreProps {
  online: boolean | null;
  daemonRunning: boolean;
  authenticating: boolean;
  pulseNonce: number;
  lastAuth: string;
  theme: ThemePreset;
  reducedMotion: boolean;
  interactive?: boolean;
  onRefreshClick?: () => void;
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;
varying vec2 vUv;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uMouseVel;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uEnergy;
uniform float uPingAge;
uniform float uLightMode;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 aspect = vec2(uRes.x / max(uRes.y, 1.0), 1.0);
  vec2 p = (vUv - 0.5) * 2.0 * aspect;

  float R = 0.64;
  vec2 q = p / R;
  float r2 = dot(q, q);
  float dist = length(q);

  float pingMask = 0.0;
  float pingRefract = 0.0;
  if (uPingAge >= 0.0 && uPingAge < 1.6) {
    float pRad = uPingAge * 1.48;
    float band = exp(-pow((dist - pRad) * 9.5, 2.0));
    float fade = 1.0 - smoothstep(0.0, 1.6, uPingAge);
    pingMask = band * fade;
    pingRefract = band * fade * 0.10;
  }

  if (r2 > 1.0) {
    if (uLightMode > 0.5) {
      float shadowDist = length(q - vec2(0.0, -0.09));
      float contactShadow = exp(-max(shadowDist - 0.88, 0.0) * 5.8) * 0.16;
      float causticSpill = exp(-length(q - vec2(0.38, -0.56)) * 2.8) * (0.16 + 0.10 * uEnergy);
      vec3 shadowCol = vec3(0.08, 0.16, 0.18);
      vec3 spillCol = mix(uColorA, uColorB, 0.45);
      vec3 outCol = mix(shadowCol, spillCol, clamp(causticSpill * 3.0, 0.0, 0.85));
      float a = contactShadow + causticSpill + pingMask * 0.42;
      gl_FragColor = vec4(mix(outCol, uColorA, pingMask), clamp(a, 0.0, 1.0));
    } else {
      float outerHalo = exp(-max(dist - 0.92, 0.0) * 3.8) * (0.28 + 0.22 * uEnergy);
      vec3 haloCol = mix(uColorA, uColorB, 0.35);
      float a = outerHalo * 0.48 + pingMask * 0.55;
      vec3 outCol = haloCol + uColorB * pingMask * 0.6;
      gl_FragColor = vec4(outCol, clamp(a, 0.0, 1.0));
    }
    return;
  }

  float z = sqrt(max(0.0, 1.0 - r2));
  vec3 N = normalize(vec3(q.x, q.y, z));
  vec3 V = normalize(vec3(uMouse.x * 0.35, uMouse.y * 0.35, 1.0));

  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndotv, 2.5);

  vec2 toMouse = q - uMouse * 0.72;
  float mDist2 = dot(toMouse, toMouse);
  float vortexFalloff = exp(-mDist2 * 3.8);
  vec2 swirlVec = vec2(-toMouse.y, toMouse.x) * length(uMouseVel) * 0.65 + uMouseVel * 0.35;

  vec2 flowUv = q * (1.75 + 0.42 * (1.0 - z)) + uMouse * 0.25 + q * pingRefract - swirlVec * vortexFalloff;
  float t = uTime * (0.32 + 0.45 * uEnergy);
  vec2 warp = vec2(
    fbm(flowUv + vec2(t * 0.55, -t * 0.35)),
    fbm(flowUv + vec2(-t * 0.42, t * 0.62) + 3.1)
  );
  float plasma = fbm(flowUv + warp * (1.15 + 0.55 * uEnergy) + vec2(0.0, t * 0.22));
  float caustic = smoothstep(0.28, 0.86, plasma);

  vec3 L = normalize(vec3(-0.56, 0.66, 0.80));
  vec3 H = normalize(L + V);
  float specSharp = pow(max(dot(N, H), 0.0), 62.0);
  float specSoft = pow(max(dot(N, H), 0.0), 14.0);
  float bounceGlow = pow(max(dot(N, normalize(vec3(0.55, -0.68, 0.48))), 0.0), 4.0);

  float edgeAA = 1.0 - smoothstep(0.968, 1.0, dist);

  if (uLightMode > 0.5) {
    vec3 crystalClear = vec3(0.92, 0.97, 0.97);
    vec3 plasmaTint = mix(uColorA, uColorB, smoothstep(0.22, 0.84, warp.x));
    vec3 body = mix(crystalClear, plasmaTint, caustic * 0.76);
    vec3 crispRim = mix(uColorA * 0.45 + vec3(0.12, 0.22, 0.26), uColorB * 0.55 + vec3(0.15), 0.5);
    body = mix(body, crispRim, fresnel * 0.34);
    body += plasmaTint * bounceGlow * 0.24;
    body += vec3(1.0) * (specSharp * 0.28 + specSoft * 0.06);
    body += uColorA * pingMask * 0.45;

    float alpha = mix(0.86, 0.96, fresnel) * edgeAA;
    gl_FragColor = vec4(clamp(body, 0.0, 1.0), clamp(alpha, 0.0, 1.0));
  } else {
    vec3 deepBase = vec3(0.025, 0.032, 0.048);
    vec3 plasmaCol = mix(uColorA, uColorB, smoothstep(0.25, 0.85, warp.x));
    vec3 core = mix(deepBase, plasmaCol * (0.68 + 0.54 * uEnergy), caustic * 0.88);
    core *= mix(0.58, 1.08, z);

    vec3 rimDispersion = vec3(
      fresnel * (uColorA.r * 0.9 + 0.2),
      fresnel * (mix(uColorA.g, uColorB.g, 0.5) * 0.95 + 0.18),
      fresnel * (uColorB.b * 0.95 + 0.25)
    );

    vec3 finalCol = core
      + rimDispersion * (0.75 + 0.45 * uEnergy)
      + vec3(1.0) * (specSharp * 0.62 + specSoft * 0.12)
      + uColorB * pingMask * 0.72;

    float alpha = mix(0.88, 0.98, fresnel) * edgeAA;
    gl_FragColor = vec4(clamp(finalCol, 0.0, 1.0), clamp(alpha, 0.0, 1.0));
  }
}
`;

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function getTargetColors(
  online: boolean | null,
  daemonRunning: boolean,
  authenticating: boolean,
  theme: ThemePreset
): { a: [number, number, number]; b: [number, number, number]; energy: number } {
  if (!daemonRunning) {
    return {
      a: hexToRgb01(theme === "light" ? "#64748b" : "#334155"),
      b: hexToRgb01(theme === "light" ? "#94a3b8" : "#475569"),
      energy: 0.15
    };
  }
  if (authenticating) {
    return {
      a: hexToRgb01("#ff4d1a"),
      b: hexToRgb01("#ffb020"),
      energy: 1.15
    };
  }
  if (online === true) {
    return {
      a: hexToRgb01(theme === "light" ? "#00d088" : "#00f0a0"),
      b: hexToRgb01(theme === "light" ? "#00b8e6" : "#22d3ee"),
      energy: 0.78
    };
  }
  return {
    a: hexToRgb01("#ff3b52"),
    b: hexToRgb01("#ff7a45"),
    energy: 0.55
  };
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

const ARC_RADIUS = 124;
const ARC_CIRCUMFERENCE = 2 * Math.PI * ARC_RADIUS;

export function GatewayCore({
  online,
  daemonRunning,
  authenticating,
  pulseNonce,
  lastAuth,
  theme,
  reducedMotion,
  interactive = true,
  onRefreshClick
}: GatewayCoreProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reticleWrapRef = useRef<SVGSVGElement>(null);
  const outerRingRef = useRef<SVGGElement>(null);
  const innerRingRef = useRef<SVGGElement>(null);
  const arcRef = useRef<SVGCircleElement>(null);
  const arcTipRef = useRef<SVGCircleElement>(null);

  const pointerTarget = useRef({ x: 0, y: 0, vx: 0, vy: 0, azimuth: 0, active: false });
  const pingStartRef = useRef<number>(-999);
  const lastPulseRef = useRef(pulseNonce);
  const wasAuthRef = useRef(authenticating);

  const physicsRef = useRef({
    outerAngle: 0,
    outerVel: 0,
    innerAngle: 0,
    innerVel: 0,
    scale: 1,
    scaleVel: 0,
    arcRatio: 1,
    arcVel: 0
  });

  const stateRef = useRef({ online, daemonRunning, authenticating, theme, reducedMotion });
  stateRef.current = { online, daemonRunning, authenticating, theme, reducedMotion };

  useEffect(() => {
    if (pulseNonce !== lastPulseRef.current) {
      lastPulseRef.current = pulseNonce;
      pingStartRef.current = performance.now() * 0.001;
      physicsRef.current.scaleVel -= 0.42;
      physicsRef.current.innerVel += 120;
    }
  }, [pulseNonce]);

  useEffect(() => {
    if (wasAuthRef.current && !authenticating) {
      physicsRef.current.scaleVel -= 0.55;
      physicsRef.current.outerVel += 95;
      physicsRef.current.innerVel -= 140;
    }
    wasAuthRef.current = authenticating;
  }, [authenticating]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.getContext !== "function" || /jsdom/i.test(navigator.userAgent)) {
      return;
    }

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        premultipliedAlpha: false,
        antialias: true
      });
    } catch {
      gl = null;
    }

    const vs = gl ? compileShader(gl, gl.VERTEX_SHADER, VERT_SRC) : null;
    const fs = gl ? compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC) : null;
    const prog = gl && vs && fs ? gl.createProgram() : null;
    let glReady = false;
    let buf: WebGLBuffer | null = null;
    let aPos = 0;
    let uRes: WebGLUniformLocation | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uMouse: WebGLUniformLocation | null = null;
    let uMouseVel: WebGLUniformLocation | null = null;
    let uColorA: WebGLUniformLocation | null = null;
    let uColorB: WebGLUniformLocation | null = null;
    let uEnergy: WebGLUniformLocation | null = null;
    let uPingAge: WebGLUniformLocation | null = null;
    let uLightMode: WebGLUniformLocation | null = null;

    if (gl && prog && vs && fs) {
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        glReady = true;
        buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
        aPos = gl.getAttribLocation(prog, "aPos");
        uRes = gl.getUniformLocation(prog, "uRes");
        uTime = gl.getUniformLocation(prog, "uTime");
        uMouse = gl.getUniformLocation(prog, "uMouse");
        uMouseVel = gl.getUniformLocation(prog, "uMouseVel");
        uColorA = gl.getUniformLocation(prog, "uColorA");
        uColorB = gl.getUniformLocation(prog, "uColorB");
        uEnergy = gl.getUniformLocation(prog, "uEnergy");
        uPingAge = gl.getUniformLocation(prog, "uPingAge");
        uLightMode = gl.getUniformLocation(prog, "uLightMode");
      }
    }

    const cur = {
      a: [0, 0.94, 0.63],
      b: [0.13, 0.83, 0.93],
      energy: 0.78,
      mx: 0,
      my: 0,
      vx: 0,
      vy: 0,
      light: stateRef.current.theme === "light" ? 1 : 0
    };

    let raf = 0;
    let lastTs = performance.now() * 0.001;
    let simTime = 0;

    const render = () => {
      const now = performance.now() * 0.001;
      const dt = Math.min(0.04, Math.max(0.001, now - lastTs));
      lastTs = now;

      const st = stateRef.current;
      const target = getTargetColors(st.online, st.daemonRunning, st.authenticating, st.theme);
      const damp = 1 - Math.exp(-dt * 4.5);

      for (let i = 0; i < 3; i++) {
        cur.a[i] += (target.a[i] - cur.a[i]) * damp;
        cur.b[i] += (target.b[i] - cur.b[i]) * damp;
      }
      cur.energy += (target.energy - cur.energy) * damp;
      cur.mx += (pointerTarget.current.x - cur.mx) * damp;
      cur.my += (pointerTarget.current.y - cur.my) * damp;

      cur.vx += (pointerTarget.current.vx - cur.vx) * (1 - Math.exp(-dt * 12));
      cur.vy += (pointerTarget.current.vy - cur.vy) * (1 - Math.exp(-dt * 12));
      pointerTarget.current.vx *= Math.exp(-dt * 6);
      pointerTarget.current.vy *= Math.exp(-dt * 6);

      const targetLight = st.theme === "light" ? 1 : 0;
      cur.light += (targetLight - cur.light) * damp;

      if (!st.reducedMotion) {
        simTime += dt;
      }

      const ph = physicsRef.current;
      if (!st.reducedMotion) {
        const targetOuter = pointerTarget.current.active
          ? pointerTarget.current.azimuth * 18
          : Math.sin(simTime * 0.35) * 4.5;
        const outerForce = (targetOuter - ph.outerAngle) * 42 - ph.outerVel * 7.8;
        ph.outerVel += outerForce * dt;
        ph.outerAngle += ph.outerVel * dt;

        const targetInnerRate = !st.daemonRunning
          ? 0
          : st.authenticating
            ? -135
            : st.online
              ? -11
              : -4;
        ph.innerVel += (targetInnerRate - ph.innerVel) * (1 - Math.exp(-dt * 5.2));
        ph.innerAngle = (ph.innerAngle + ph.innerVel * dt) % 360;

        const scaleForce = (1 - ph.scale) * 190 - ph.scaleVel * 14;
        ph.scaleVel += scaleForce * dt;
        ph.scale = Math.max(0.9, Math.min(1.08, ph.scale + ph.scaleVel * dt));

        const targetArc = !st.daemonRunning ? 0 : st.authenticating ? 0.65 : st.online ? 1 : 0.2;
        const arcForce = (targetArc - ph.arcRatio) * 68 - ph.arcVel * 11;
        ph.arcVel += arcForce * dt;
        ph.arcRatio = Math.max(0, Math.min(1, ph.arcRatio + ph.arcVel * dt));
      } else {
        ph.scale = 1;
        ph.arcRatio = !st.daemonRunning ? 0 : st.authenticating ? 0.65 : st.online ? 1 : 0.2;
      }

      if (reticleWrapRef.current) {
        reticleWrapRef.current.style.transform = `scale(${ph.scale.toFixed(4)})`;
      }
      if (outerRingRef.current) {
        outerRingRef.current.setAttribute(
          "transform",
          `rotate(${ph.outerAngle.toFixed(2)} 160 160)`
        );
      }
      if (innerRingRef.current) {
        innerRingRef.current.setAttribute(
          "transform",
          `rotate(${ph.innerAngle.toFixed(2)} 160 160)`
        );
      }
      if (arcRef.current) {
        const offset = ARC_CIRCUMFERENCE * (1 - ph.arcRatio);
        arcRef.current.setAttribute("stroke-dashoffset", offset.toFixed(2));
      }
      if (arcTipRef.current) {
        const rad = (-90 + ph.arcRatio * 360) * (Math.PI / 180);
        arcTipRef.current.setAttribute("cx", (160 + ARC_RADIUS * Math.cos(rad)).toFixed(2));
        arcTipRef.current.setAttribute("cy", (160 + ARC_RADIUS * Math.sin(rad)).toFixed(2));
        arcTipRef.current.style.opacity = ph.arcRatio > 0.02 ? "1" : "0";
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (gl && glReady && prog && w > 0 && h > 0) {
        const pw = Math.floor(w * dpr);
        const phPx = Math.floor(h * dpr);
        if (canvas.width !== pw || canvas.height !== phPx) {
          canvas.width = pw;
          canvas.height = phPx;
        }
        gl.viewport(0, 0, pw, phPx);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

        gl.uniform2f(uRes, pw, phPx);
        gl.uniform1f(uTime, simTime);
        gl.uniform2f(uMouse, cur.mx, cur.my);
        gl.uniform2f(uMouseVel, cur.vx, cur.vy);
        gl.uniform3f(uColorA, cur.a[0], cur.a[1], cur.a[2]);
        gl.uniform3f(uColorB, cur.b[0], cur.b[1], cur.b[2]);
        gl.uniform1f(uEnergy, cur.energy);
        gl.uniform1f(uPingAge, now - pingStartRef.current);
        gl.uniform1f(uLightMode, cur.light);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }

      if (!st.reducedMotion) {
        raf = window.requestAnimationFrame(render);
      }
    };

    render();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      if (gl) {
        if (buf) gl.deleteBuffer(buf);
        if (prog) gl.deleteProgram(prog);
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
      }
    };
  }, [reducedMotion]);

  const ticks = useMemo(() => {
    const arr: Array<{ x1: number; y1: number; x2: number; y2: number; major: boolean }> = [];
    for (let i = 0; i < 72; i++) {
      const a = (i * 5 * Math.PI) / 180;
      const major = i % 6 === 0;
      const rIn = major ? 131 : 135;
      const rOut = 140;
      arr.push({
        x1: 160 + rIn * Math.cos(a),
        y1: 160 + rIn * Math.sin(a),
        x2: 160 + rOut * Math.cos(a),
        y2: 160 + rOut * Math.sin(a),
        major
      });
    }
    return arr;
  }, []);

  const authTime = lastAuth ? lastAuth.slice(11, 16) : "—";

  return (
    <div
      className={`gateway-core ${interactive ? "is-interactive" : ""}`}
      onMouseMove={(e) => {
        if (!interactive) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        const ny = -(((e.clientY - rect.top) / rect.height - 0.5) * 2);
        const dvx = pointerTarget.current.active ? (nx - pointerTarget.current.x) * 6 : 0;
        const dvy = pointerTarget.current.active ? (ny - pointerTarget.current.y) * 6 : 0;
        pointerTarget.current = {
          x: nx,
          y: ny,
          vx: Math.max(-1.5, Math.min(1.5, pointerTarget.current.vx * 0.5 + dvx)),
          vy: Math.max(-1.5, Math.min(1.5, pointerTarget.current.vy * 0.5 + dvy)),
          azimuth: Math.atan2(ny, nx),
          active: true
        };
      }}
      onMouseLeave={() => {
        pointerTarget.current.active = false;
        pointerTarget.current.x = 0;
        pointerTarget.current.y = 0;
      }}
      onClick={() => {
        if (!interactive) return;
        pingStartRef.current = performance.now() * 0.001;
        physicsRef.current.scaleVel -= 0.45;
        physicsRef.current.innerVel += 125;
        onRefreshClick?.();
      }}
      title={interactive ? "移动指针扰动内部涡旋 · 点击同步最新状态" : undefined}
    >
      <canvas ref={canvasRef} className="gateway-gl-canvas" />

      <svg ref={reticleWrapRef} viewBox="0 0 320 320" className="gateway-reticle" aria-hidden="true">
        <g ref={outerRingRef}>
          <circle cx="160" cy="160" r="144" className="reticle-ring" />
          {ticks.map((tk, i) => (
            <line
              key={i}
              x1={tk.x1}
              y1={tk.y1}
              x2={tk.x2}
              y2={tk.y2}
              className={tk.major ? "reticle-tick is-major" : "reticle-tick"}
            />
          ))}
          <text x="160" y="12" textAnchor="middle" className="reticle-deg">000°</text>
          <text x="160" y="314" textAnchor="middle" className="reticle-deg">180°</text>
          <text x="311" y="163" textAnchor="middle" className="reticle-deg">090°</text>
          <text x="9" y="163" textAnchor="middle" className="reticle-deg">270°</text>
        </g>

        <g ref={innerRingRef}>
          <path d="M 148 45 L 160 39 L 172 45" className="reticle-bracket" />
          <path d="M 148 275 L 160 281 L 172 275" className="reticle-bracket" />
          <path d="M 45 148 L 39 160 L 45 172" className="reticle-bracket" />
          <path d="M 275 148 L 281 160 L 275 172" className="reticle-bracket" />
        </g>

        <circle
          cx="160"
          cy="160"
          r={ARC_RADIUS}
          className="reticle-track"
          transform="rotate(-90 160 160)"
        />
        <circle
          ref={arcRef}
          cx="160"
          cy="160"
          r={ARC_RADIUS}
          className={`reticle-arc ${authenticating ? "is-auth" : online ? "is-ok" : "is-bad"}`}
          strokeDasharray={ARC_CIRCUMFERENCE}
          strokeDashoffset={0}
          transform="rotate(-90 160 160)"
        />
        <circle
          ref={arcTipRef}
          cx="160"
          cy="36"
          r="3.4"
          className={`reticle-tip ${authenticating ? "is-auth" : online ? "is-ok" : "is-bad"}`}
        />
      </svg>

      {interactive && (
        <div className="gateway-center-hud">
          {authenticating ? (
            <>
              <span className="mono core-stage-tag">AUTH HANDSHAKE</span>
              <strong className="mono core-metric">SYNC</strong>
            </>
          ) : (
            <>
              <span className="mono core-sub-tag">
                {!daemonRunning ? "DAEMON HALT" : online ? "EPORTAL LOCKED" : "LINK LOST"}
              </span>
              <strong className="mono core-metric">
                {!daemonRunning ? "—" : online ? authTime : "OFFLINE"}
              </strong>
              <span className="mono core-click-hint">CLICK TO SYNC</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}
