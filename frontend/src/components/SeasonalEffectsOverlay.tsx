import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, useLocation } from "react-router-dom";
import { FiPause, FiPlay, FiX, FiArrowRight } from "react-icons/fi";
import {
  DEFAULT_SEASONAL_EFFECTS_CONFIG,
  SEASONAL_EFFECTS_UPDATED_EVENT,
  SEASON_TYPE_META,
  getEffectiveMotionSettings,
  normalizeSeasonalEffectsConfig,
  resolveActiveSeasonalEffect,
  type SeasonEffectType,
  type SeasonalEffectRule,
  type SeasonalEffectsSystemConfig,
  type SeasonalMotionSettings,
  type SeasonalRibbonConfig,
} from "../../../shared/seasonalEffectsHelpers";
import { getGlobalCalendarMotionById } from "../../../shared/globalCalendarMotions";
import { drawCalendarShape } from "../utils/seasonalShapeRenderer";

const USER_PAUSE_STORAGE_KEY = "seasonal_effects_user_paused";

interface SeasonalEffectsContextValue {
  config: SeasonalEffectsSystemConfig;
  activeEffect: SeasonalEffectRule | null;
  userPaused: boolean;
  setUserPaused: (paused: boolean) => void;
  reducedMotionPreferred: boolean;
  refreshConfig: () => Promise<void>;
}

const SeasonalEffectsContext = createContext<SeasonalEffectsContextValue>({
  config: DEFAULT_SEASONAL_EFFECTS_CONFIG,
  activeEffect: resolveActiveSeasonalEffect(DEFAULT_SEASONAL_EFFECTS_CONFIG),
  userPaused: false,
  setUserPaused: () => undefined,
  reducedMotionPreferred: false,
  refreshConfig: async () => undefined,
});

function useSeasonalEffects() {
  return useContext(SeasonalEffectsContext);
}

export function SeasonalEffectsProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SeasonalEffectsSystemConfig>(
    DEFAULT_SEASONAL_EFFECTS_CONFIG
  );
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [userPaused, setUserPausedState] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(USER_PAUSE_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [reducedMotionPreferred, setReducedMotionPreferred] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const setUserPaused = useCallback((paused: boolean) => {
    setUserPausedState(paused);
    try {
      localStorage.setItem(USER_PAUSE_STORAGE_KEY, paused ? "true" : "false");
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/seasonal-effects");
      if (!res.ok) return;
      const payload = (await res.json()) as { config?: SeasonalEffectsSystemConfig };
      if (payload?.config) {
        setConfig(normalizeSeasonalEffectsConfig(payload.config));
      }
    } catch {
      // keep fallback config cleanly
    }
  }, []);

  useEffect(() => {
    void refreshConfig();
    const handleUpdate = () => {
      void refreshConfig();
    };
    window.addEventListener(SEASONAL_EFFECTS_UPDATED_EVENT, handleUpdate);
    const interval = window.setInterval(() => {
      setNowTick(Date.now());
    }, 30_000);
    return () => {
      window.removeEventListener(SEASONAL_EFFECTS_UPDATED_EVENT, handleUpdate);
      window.clearInterval(interval);
    };
  }, [refreshConfig]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const listener = (e: MediaQueryListEvent) => setReducedMotionPreferred(e.matches);
    mq.addEventListener?.("change", listener);
    return () => mq.removeEventListener?.("change", listener);
  }, []);

  const activeEffect = useMemo(
    () => resolveActiveSeasonalEffect(config, new Date(nowTick)),
    [config, nowTick]
  );

  const value = useMemo<SeasonalEffectsContextValue>(
    () => ({
      config,
      activeEffect,
      userPaused,
      setUserPaused,
      reducedMotionPreferred,
      refreshConfig,
    }),
    [config, activeEffect, userPaused, setUserPaused, reducedMotionPreferred, refreshConfig]
  );

  return (
    <SeasonalEffectsContext.Provider value={value}>
      {children}
    </SeasonalEffectsContext.Provider>
  );
}

interface Particle {
  x: number;
  y: number;
  radius: number;
  vy: number;
  vx: number;
  phase: number;
  angle: number;
  spin: number;
  isSoftCircle: boolean;
  useSecondary: boolean;
  alphaScale: number;
}

function drawSnowflake(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, r * 0.16);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(cos * r, sin * r);
    ctx.stroke();

    // Small crystal side branches
    const bx = cos * r * 0.58;
    const by = sin * r * 0.58;
    const branchLen = r * 0.3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.65) * branchLen, by + Math.sin(a + 0.65) * branchLen);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.65) * branchLen, by + Math.sin(a - 0.65) * branchLen);
    ctx.stroke();
  }
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.34;
    const a = (Math.PI / 4) * i;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, r * 0.35);
  ctx.bezierCurveTo(-r, -r * 0.45, -r * 0.55, -r, 0, -r * 0.35);
  ctx.bezierCurveTo(r * 0.55, -r, r, -r * 0.45, 0, r * 0.35);
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.9, r * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLantern(ctx: CanvasRenderingContext2D, r: number, primary: string, secondary: string) {
  // Soft warm glow halo
  const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.9);
  grad.addColorStop(0, primary);
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Octagonal Vesak lantern body
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-r * 0.55, -r * 0.72, r * 1.1, r * 1.44, r * 0.28);
  ctx.fill();

  // Tassel tail
  ctx.strokeStyle = secondary;
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.72);
  ctx.lineTo(0, r * 1.35);
  ctx.stroke();
}

function drawAutumnLeaf(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.85, -r * 0.2, 0, r);
  ctx.quadraticCurveTo(-r * 0.85, -r * 0.2, 0, -r);
  ctx.fill();
}

export function SeasonalParticleCanvas({
  seasonType,
  calendarMotionId,
  motion,
  className = "",
  paused = false,
  interactive = false,
}: {
  seasonType: SeasonEffectType;
  calendarMotionId?: string;
  motion: SeasonalMotionSettings;
  className?: string;
  paused?: boolean;
  interactive?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const effective = useMemo(() => getEffectiveMotionSettings(motion), [motion]);
  const calendarMotion = useMemo(
    () => getGlobalCalendarMotionById(calendarMotionId),
    [calendarMotionId]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || paused) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const pattern =
      calendarMotion?.motionPattern ||
      (seasonType === "vesak" || seasonType === "diwali" ? "rising" : "falling");
    const isRising = pattern === "rising";
    const isSwirl = pattern === "swirl";
    const isBurst = pattern === "burst";
    const isFloat = pattern === "float";

    const resize = () => {
      const parent = canvas.parentElement;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent ? parent.clientWidth : window.innerWidth;
      height = parent ? parent.clientHeight : window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const onPointerMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointerRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };
    if (interactive) {
      canvas.addEventListener("mousemove", onPointerMove);
      canvas.addEventListener("mouseleave", onPointerLeave);
    }

    const particles: Particle[] = Array.from({ length: effective.density }, (_, idx) => {
      const radius =
        effective.circleSizeMin +
        Math.random() * Math.max(1, effective.circleSizeMax - effective.circleSizeMin);
      const baseSpeed = (0.45 + Math.random() * 0.85) * effective.speed;
      const burstAngle = (Math.PI * 2 * idx) / Math.max(1, effective.density) + Math.random() * 0.4;
      return {
        x: isBurst ? width * 0.5 + (Math.random() - 0.5) * 60 : Math.random() * Math.max(width, 320),
        y: isBurst ? height * 0.5 + (Math.random() - 0.5) * 40 : Math.random() * Math.max(height, 240),
        radius,
        vy: isBurst
          ? Math.sin(burstAngle) * baseSpeed * 0.9
          : isRising
          ? -baseSpeed * 0.72
          : isFloat
          ? (Math.random() - 0.5) * baseSpeed * 0.35
          : isSwirl
          ? -baseSpeed * 0.25 + (Math.random() - 0.5) * 0.35
          : baseSpeed,
        vx: isBurst
          ? Math.cos(burstAngle) * baseSpeed * 0.9
          : isSwirl
          ? (0.45 + Math.random() * 0.5) * effective.speed
          : effective.windDrift * (0.4 + Math.random() * 0.6),
        phase: Math.random() * Math.PI * 2,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.015 * effective.speed,
        isSoftCircle: effective.includeSoftCircles && idx % 4 === 0,
        useSecondary: idx % 2 === 1,
        alphaScale: 0.62 + Math.random() * 0.38,
      };
    });

    const startTime = performance.now();

    const frame = (now: number) => {
      const elapsedSec = (now - startTime) / 1000;
      const cycleFreq = (Math.PI * 2) / Math.max(4, effective.cycleSeconds);
      ctx.clearRect(0, 0, width, height);

      const ptr = pointerRef.current;

      for (const p of particles) {
        if (isSwirl) {
          p.x += p.vx + Math.cos(elapsedSec * cycleFreq + p.phase) * 0.55;
          p.y += p.vy + Math.sin(elapsedSec * cycleFreq * 1.4 + p.phase) * (effective.swayAmplitude * 0.03);
        } else if (isFloat) {
          p.x += p.vx + Math.sin(elapsedSec * cycleFreq + p.phase) * (effective.swayAmplitude * 0.016);
          p.y += p.vy + Math.cos(elapsedSec * cycleFreq * 0.8 + p.phase) * 0.25;
        } else if (isBurst) {
          p.x += p.vx;
          p.y += p.vy;
        } else {
          p.y += p.vy;
          p.x += p.vx + Math.sin(elapsedSec * cycleFreq + p.phase) * (effective.swayAmplitude * 0.014);
        }

        // Interactive cursor swirl/repulsion
        if (interactive && ptr.active) {
          const dx = p.x - ptr.x;
          const dy = p.y - ptr.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 110) {
            const force = ((110 - dist) / 110) * 2.4;
            p.x += (dx / dist) * force - (dy / dist) * force * 0.35;
            p.y += (dy / dist) * force + (dx / dist) * force * 0.35;
          }
        }

        p.angle += p.spin;

        const pad = p.radius * 3 + 12;
        if (isBurst && (p.x < -pad || p.x > width + pad || p.y < -pad || p.y > height + pad)) {
          p.x = width * 0.5 + (Math.random() - 0.5) * 24;
          p.y = height * 0.5 + (Math.random() - 0.5) * 24;
        } else {
          if (!isRising && p.y > height + pad) {
            p.y = -pad;
            p.x = Math.random() * width;
          } else if (isRising && p.y < -pad) {
            p.y = height + pad;
            p.x = Math.random() * width;
          } else if ((isSwirl || isFloat) && p.y < -pad) {
            p.y = height + pad;
          } else if ((isSwirl || isFloat) && p.y > height + pad) {
            p.y = -pad;
          }
          if (p.x > width + pad) p.x = -pad;
          if (p.x < -pad) p.x = width + pad;
        }

        const color = p.useSecondary ? effective.secondaryColor : effective.primaryColor;
        const altColor = p.useSecondary ? effective.primaryColor : effective.secondaryColor;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = Math.min(0.9, Math.max(0.12, effective.opacity * p.alphaScale));

        if (p.isSoftCircle) {
          const grad = ctx.createRadialGradient(0, 0, p.radius * 0.1, 0, 0, p.radius * 1.45);
          grad.addColorStop(0, color);
          grad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius * 1.45, 0, Math.PI * 2);
          ctx.fill();
        } else if (calendarMotion) {
          const keepUpright =
            calendarMotion.shapeKind === "stupa" ||
            calendarMotion.shapeKind === "vesak_lantern" ||
            calendarMotion.shapeKind === "red_lantern" ||
            calendarMotion.shapeKind === "menorah" ||
            calendarMotion.shapeKind === "buddha" ||
            calendarMotion.shapeKind === "diya" ||
            calendarMotion.shapeKind === "lotus_lamp" ||
            calendarMotion.shapeKind === "eiffel" ||
            calendarMotion.shapeKind === "birdhouse" ||
            calendarMotion.shapeKind === "pine_tree" ||
            calendarMotion.shapeKind === "chess_knight";
          if (!keepUpright) {
            ctx.rotate(p.angle * 0.45);
          }
          drawCalendarShape(ctx, calendarMotion.shapeKind, p.radius * 1.2, color, altColor);
        } else {
          ctx.rotate(p.angle);
          if (seasonType === "christmas") {
            drawSnowflake(ctx, p.radius, color);
          } else if (seasonType === "new_year" || seasonType === "diwali") {
            drawFourPointStar(ctx, p.radius, color);
          } else if (seasonType === "valentine") {
            drawHeart(ctx, p.radius, color);
          } else if (seasonType === "vesak") {
            ctx.rotate(-p.angle);
            drawLantern(ctx, p.radius, effective.primaryColor, effective.secondaryColor);
          } else if (seasonType === "autumn") {
            drawAutumnLeaf(ctx, p.radius, color);
          } else {
            drawPetal(ctx, p.radius, color);
          }
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      if (interactive) {
        canvas.removeEventListener("mousemove", onPointerMove);
        canvas.removeEventListener("mouseleave", onPointerLeave);
      }
    };
  }, [seasonType, calendarMotion, effective, paused, interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`w-full h-full block ${className}`}
    />
  );
}

export function SeasonalCanvasOverlay() {
  const { pathname } = useLocation();
  const { config, activeEffect, userPaused, setUserPaused, reducedMotionPreferred } =
    useSeasonalEffects();

  const lowerPath = pathname.toLowerCase();
  const suppressOnRoute =
    lowerPath.startsWith("/admin") ||
    lowerPath.startsWith("/services/") ||
    lowerPath.startsWith("/productcategoriesadmin") ||
    lowerPath.startsWith("/pageadsadmin") ||
    lowerPath.startsWith("/ordermanageadmin") ||
    lowerPath.startsWith("/blogsadmin") ||
    lowerPath.startsWith("/chatbotadmin");

  if (!config.masterEnabled || !activeEffect || suppressOnRoute) return null;
  const blockedByReducedMotion = config.respectReducedMotion && reducedMotionPreferred;
  const isPaused = userPaused || blockedByReducedMotion;

  return (
    <>
      {!isPaused && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-30 overflow-hidden"
        >
          <SeasonalParticleCanvas
            seasonType={activeEffect.seasonType}
            calendarMotionId={activeEffect.calendarMotionId}
            motion={activeEffect.motion}
          />
        </div>
      )}

      {config.allowVisitorPauseToggle && !blockedByReducedMotion && (
        <button
          type="button"
          onClick={() => setUserPaused(!userPaused)}
          title={
            userPaused
              ? `Resume gentle ${SEASON_TYPE_META[activeEffect.seasonType].label} effect`
              : `Pause ${SEASON_TYPE_META[activeEffect.seasonType].label} motion for calm viewing`
          }
          className="fixed bottom-4 left-4 z-40 px-2.5 py-1.5 rounded-full bg-slate-900/75 hover:bg-slate-900 text-white text-[11px] font-semibold backdrop-blur-xs border border-white/20 shadow-md inline-flex items-center gap-1.5 cursor-pointer transition-all"
        >
          {userPaused ? <FiPlay className="text-xs" /> : <FiPause className="text-xs" />}
          <span className="hidden sm:inline">
            {userPaused ? "Resume Seasonal Effect" : "Pause Seasonal Motion"}
          </span>
        </button>
      )}
    </>
  );
}

export function SeasonalRibbonPreview({
  ribbon,
  placement,
  onDismiss,
  interactiveLinks = true,
}: {
  ribbon: SeasonalRibbonConfig;
  placement: "header" | "footer";
  onDismiss?: () => void;
  interactiveLinks?: boolean;
}) {
  if (!ribbon.enabled || !ribbon.text.trim()) return null;

  const isGarland = ribbon.style === "garland";
  const isShimmer = ribbon.style === "shimmer";

  return (
    <div
      role="region"
      aria-label={placement === "header" ? "Seasonal header announcement" : "Seasonal footer announcement"}
      className="relative w-full overflow-hidden border-y border-white/15"
      style={{
        backgroundColor: ribbon.bgColor,
        color: ribbon.textColor,
      }}
    >
      {/* Subtle garland / shimmer accents */}
      {isGarland && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 opacity-80"
          style={{
            backgroundImage: `repeating-linear-gradient(90deg, ${ribbon.accentColor} 0 12px, transparent 12px 24px)`,
          }}
        />
      )}
      {isShimmer && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${ribbon.accentColor} 50%, transparent 100%)`,
          }}
        />
      )}

      <div className="relative z-10 max-w-[1720px] mx-auto px-4 sm:px-8 py-2 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 min-w-0">
          {ribbon.badgeText && (
            <span
              className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider shrink-0"
              style={{
                backgroundColor: ribbon.accentColor,
                color: "#0f172a",
              }}
            >
              {ribbon.badgeText}
            </span>
          )}
          <span className="font-semibold tracking-tight leading-snug text-center sm:text-left">
            {ribbon.text}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {ribbon.ctaLabel &&
            (interactiveLinks ? (
              <Link
                to={ribbon.ctaUrl || "/deals"}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold no-underline transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: ribbon.accentColor,
                  color: "#0f172a",
                }}
              >
                <span>{ribbon.ctaLabel}</span>
                <FiArrowRight className="text-[11px]" />
              </Link>
            ) : (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold"
                style={{
                  backgroundColor: ribbon.accentColor,
                  color: "#0f172a",
                }}
              >
                <span>{ribbon.ctaLabel}</span>
                <FiArrowRight className="text-[11px]" />
              </span>
            ))}

          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss seasonal ribbon"
              className="p-1 rounded hover:bg-white/15 bg-transparent border-0 cursor-pointer"
              style={{ color: ribbon.textColor }}
            >
              <FiX className="text-xs" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function SeasonalRibbonBar({ placement }: { placement: "header" | "footer" }) {
  const { config, activeEffect } = useSeasonalEffects();
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  if (!config.masterEnabled || !activeEffect) return null;
  const ribbon = placement === "header" ? activeEffect.headerRibbon : activeEffect.footerRibbon;
  const key = `${activeEffect.id}-${placement}`;
  if (!ribbon?.enabled || dismissedKey === key) return null;

  return (
    <SeasonalRibbonPreview
      ribbon={ribbon}
      placement={placement}
      onDismiss={() => setDismissedKey(key)}
    />
  );
}
