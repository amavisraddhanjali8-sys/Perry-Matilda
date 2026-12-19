import {
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  PERRY_MATILDA_RIG_ASSETS,
  PERRY_MATILDA_TRANSPARENT_RIG_ASSETS,
  type PerryContactField,
} from "../utils/contactShowcaseHelpers";

export type PerryRigPose = "laptop" | "wave" | "handshake" | "guide" | "call";
export type PerryWaveStyle = "hi" | "bye" | "celebrate";
export type PerryCallState = "idle" | "ringing" | "connected";

export interface PerryMatildaRigProps {
  pose: PerryRigPose;
  waveStyle?: PerryWaveStyle;
  callState?: PerryCallState;
  actionTick?: number;
  isShaking?: boolean;
  isDraggingHand?: boolean;
  handshakeOffsetPct?: number;
  handshakeInvite?: boolean;
  guideTarget?: PerryContactField;
  isTyping?: boolean;
  happyBlink?: boolean;
  enableBlink?: boolean;
  showMotionArcs?: boolean;
  interactiveHand?: boolean;
  interactiveCall?: boolean;
  onHandClick?: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  onHandPointerDown?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onHandPointerMove?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onHandPointerUp?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onHandPointerCancel?: (e: ReactPointerEvent<HTMLButtonElement>) => void;
  onCallPhoneClick?: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  onError?: () => void;
  transparentBg?: boolean;
  className?: string;
}

const PRELOAD_URLS = Object.values(PERRY_MATILDA_RIG_ASSETS);
const TRANSPARENT_PRELOAD_URLS = Object.values(PERRY_MATILDA_TRANSPARENT_RIG_ASSETS);
let preloadedOnce = false;
let transparentPreloadedOnce = false;

function preloadRigAssets(transparentBg = false) {
  if (typeof window === "undefined") return;
  if (transparentBg) {
    if (transparentPreloadedOnce) return;
    transparentPreloadedOnce = true;
    for (const url of TRANSPARENT_PRELOAD_URLS) {
      const img = new window.Image();
      img.referrerPolicy = "no-referrer";
      img.src = url;
    }
    return;
  }
  if (preloadedOnce) return;
  preloadedOnce = true;
  for (const url of PRELOAD_URLS) {
    const img = new window.Image();
    img.referrerPolicy = "no-referrer";
    img.src = url;
  }
}

const GUIDE_ANGLES: Record<PerryContactField, number> = {
  name: -9,
  email: 0,
  message: 9,
  none: -2,
};

const IMG_BASE_CLASS =
  "absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none";

/**
 * Multi-layer articulated rig for the exact Perry Matilda 3D character.
 * Composites opaque bases + feathered transparent hand, sleeve-cuff, and eyelid
 * layers onto an internal pure-white surface so a parent with `mix-blend-multiply`
 * drops out the white backdrop cleanly without making moving hands translucent.
 */
export default function PerryMatildaRig({
  pose,
  waveStyle = "hi",
  callState = "idle",
  actionTick = 0,
  isShaking = false,
  isDraggingHand = false,
  handshakeOffsetPct = 0,
  handshakeInvite = false,
  guideTarget = "none",
  isTyping = false,
  happyBlink = false,
  enableBlink = true,
  showMotionArcs = true,
  interactiveHand = false,
  interactiveCall = false,
  onHandClick,
  onHandPointerDown,
  onHandPointerMove,
  onHandPointerUp,
  onHandPointerCancel,
  onCallPhoneClick,
  onError,
  transparentBg = false,
  className = "",
}: PerryMatildaRigProps) {
  const prefersReducedMotion = useReducedMotion();
  const [autoBlinking, setAutoBlinking] = useState(false);
  const assets = transparentBg ? PERRY_MATILDA_TRANSPARENT_RIG_ASSETS : PERRY_MATILDA_RIG_ASSETS;

  useEffect(() => {
    preloadRigAssets(transparentBg);
  }, [transparentBg]);

  // Natural randomized human eye-blink rhythm (with occasional realistic double-blink)
  useEffect(() => {
    if (!enableBlink || prefersReducedMotion || typeof window === "undefined") {
      setAutoBlinking(false);
      return;
    }

    let cancelled = false;
    const timers: number[] = [];

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timers.push(id);
      return id;
    };

    const runBlinkCycle = () => {
      if (cancelled) return;
      const waitMs = 2800 + Math.random() * 2800;
      schedule(() => {
        if (cancelled) return;
        setAutoBlinking(true);
        schedule(() => {
          if (cancelled) return;
          setAutoBlinking(false);
          if (Math.random() < 0.24) {
            schedule(() => {
              if (cancelled) return;
              setAutoBlinking(true);
              schedule(() => {
                if (cancelled) return;
                setAutoBlinking(false);
                runBlinkCycle();
              }, 115);
            }, 145);
          } else {
            runBlinkCycle();
          }
        }, 130);
      }, waitMs);
    };

    runBlinkCycle();
    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [enableBlink, prefersReducedMotion]);

  const isBlinking = !prefersReducedMotion && (happyBlink || autoBlinking);
  const clampedOffset = Math.max(-2.1, Math.min(2.1, handshakeOffsetPct));

  // Hand wave kinematics pivoted strictly inside the left-side red knitted cuff (25.9%, 40.1%)
  const waveRotate =
    prefersReducedMotion || pose !== "wave"
      ? 0
      : waveStyle === "bye"
        ? [0, 15, -13, 14, -12, 9, -5, 0]
        : waveStyle === "celebrate"
          ? [0, -15, 19, -15, 19, -13, 15, -6, 0]
          : [0, -14, 18, -13, 17, -11, 12, -5, 0];

  const waveDuration = waveStyle === "bye" ? 2.05 : 1.75;
  const waveRepeatDelay = waveStyle === "bye" ? 1.8 : 2.1;

  // Handshake kinematics pivoted at outstretched right hand center (39.8%, 51.4%)
  const handshakeAnimate =
    prefersReducedMotion || pose !== "handshake"
      ? { y: "0%", rotate: 0, scale: 1 }
      : isDraggingHand
        ? {
            y: `${clampedOffset}%`,
            rotate: clampedOffset * 3.1,
            scale: 1.07 - Math.abs(clampedOffset) * 0.015,
          }
        : isShaking
          ? {
              y: ["0%", "-1.85%", "1.8%", "-1.7%", "1.7%", "-1.25%", "0.95%", "0%"],
              rotate: [0, -6.5, 6, -6, 5.5, -4, 2.8, 0],
              scale: [1.02, 1.09, 1.0, 1.08, 1.0, 1.06, 1.01, 1.03],
            }
          : {
              y: ["0%", "-0.55%", "0%"],
              rotate: [0, -1.8, 0],
              scale: [1.01, 1.045, 1.01],
            };

  const handshakeTransition = prefersReducedMotion
    ? { duration: 0 }
    : isDraggingHand
      ? { type: "spring" as const, stiffness: 460, damping: 28, mass: 0.55 }
      : isShaking
        ? { duration: 1.32, ease: "easeInOut" as const }
        : { duration: 2.0, repeat: Infinity, ease: "easeInOut" as const };

  // Guide hand beckoning kinematics pivoted inside right-side red knitted cuff (75.9%, 46.7%)
  const guideBaseAngle = GUIDE_ANGLES[guideTarget] ?? -2;
  const guideAnimate =
    prefersReducedMotion || pose !== "guide"
      ? { rotate: 0, x: "0%" }
      : {
          rotate: [
            guideBaseAngle - 2.5,
            guideBaseAngle + 5,
            guideBaseAngle - 2,
            guideBaseAngle,
          ],
          x: ["0%", "0.55%", "0%", "0%"],
        };

  return (
    <motion.div
      animate={
        prefersReducedMotion
          ? { scaleX: 1, scaleY: 1, y: "0%", rotate: 0 }
          : pose === "call" && callState === "ringing"
            ? {
                scaleY: [1, 1.01, 1, 1.008, 1],
                scaleX: [1, 0.996, 1, 0.997, 1],
                y: ["0%", "-0.34%", "0%", "-0.26%", "0%"],
                rotate: [0, -1.25, 1.15, -0.95, 0.8, -0.4, 0],
              }
            : pose === "call" && callState === "connected"
              ? {
                  scaleY: [1, 1.01, 0.998, 1.008, 1],
                  scaleX: [1, 0.996, 1.001, 0.997, 1],
                  y: ["0%", "-0.24%", "0.1%", "-0.18%", "0%"],
                  rotate: [0, -0.85, 0.65, -0.45, 0],
                }
              : pose === "laptop" && isTyping
                ? {
                    scaleY: [1, 1.008, 0.997, 1.007, 1],
                    scaleX: [1, 0.997, 1.002, 0.998, 1],
                    y: ["0%", "-0.32%", "0.1%", "-0.28%", "0%"],
                    rotate: 0,
                  }
                : {
                    scaleY: [1, 1.011, 1],
                    scaleX: [1, 0.996, 1],
                    y: "0%",
                    rotate: 0,
                  }
      }
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : pose === "call" && callState === "ringing"
            ? { duration: 0.78, repeat: Infinity, repeatDelay: 0.85, ease: "easeInOut" }
            : pose === "call" && callState === "connected"
              ? { duration: 2.8, repeat: Infinity, ease: "easeInOut" }
              : pose === "laptop" && isTyping
                ? { duration: 0.72, repeat: Infinity, ease: "easeInOut" }
                : { duration: 3.8, repeat: Infinity, ease: "easeInOut" }
      }
      className={`relative aspect-[3/4] overflow-hidden ${
        transparentBg ? "bg-transparent" : "bg-white"
      } origin-bottom select-none ${className}`}
    >
      {/* Pose 1: Original uploaded character holding open silver laptop */}
      <div
        aria-hidden={pose !== "laptop"}
        className={`absolute inset-0 transition-opacity duration-200 ease-out ${
          pose === "laptop" ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <img
          src={assets.laptop}
          alt="Perry Matilda holding her laptop"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={onError}
          className={IMG_BASE_CLASS}
        />
      </div>

      {/* Pose 2: Articulated friendly hand wave (Hi / Bye / Celebrate) */}
      <div
        aria-hidden={pose !== "wave"}
        className={`absolute inset-0 transition-opacity duration-200 ease-out ${
          pose === "wave" ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <img
          src={assets.waveBase}
          alt="Perry Matilda waving"
          referrerPolicy="no-referrer"
          draggable={false}
          className={IMG_BASE_CLASS}
        />
        <motion.img
          key={`wave-hand-${waveStyle}-${actionTick}`}
          src={assets.waveHand}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          animate={{ rotate: waveRotate }}
          transition={
            prefersReducedMotion || pose !== "wave"
              ? { duration: 0.2 }
              : {
                  duration: waveDuration,
                  repeat: Infinity,
                  repeatDelay: waveRepeatDelay,
                  ease: "easeInOut",
                }
          }
          className={`${IMG_BASE_CLASS} origin-[25.9%_40.1%] z-10 will-change-transform`}
        />
        {/* Red knitted sleeve cuff cap keeps rotating wrist neatly tucked inside the sweater */}
        <img
          src={assets.waveCuff}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          className={`${IMG_BASE_CLASS} z-20`}
        />

        {/* Subtle kinetic wave arcs flanking fingertips */}
        {showMotionArcs && !prefersReducedMotion && pose === "wave" && (
          <motion.svg
            key={`wave-arcs-${waveStyle}-${actionTick}`}
            viewBox="0 0 80 60"
            fill="none"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.85, 0.35, 0.85, 0.2, 0] }}
            transition={{
              duration: waveDuration,
              repeat: Infinity,
              repeatDelay: waveRepeatDelay,
              ease: "easeInOut",
            }}
            className="pointer-events-none absolute left-[10%] top-[27%] w-[19%] h-[10%] z-20"
          >
            <path
              d="M22 44 C13 33, 13 21, 22 10"
              stroke="#e6192e"
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.7"
            />
            <path
              d="M11 39 C5 31, 5 23, 11 15"
              stroke="#f43f5e"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.45"
            />
          </motion.svg>
        )}
      </div>

      {/* Pose 3: Articulated human handshake (auto 3-pump + real-time pointer grip drag) */}
      <div
        aria-hidden={pose !== "handshake"}
        className={`absolute inset-0 transition-opacity duration-200 ease-out ${
          pose === "handshake" ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <img
          src={assets.handshakeBase}
          alt="Perry Matilda offering a handshake"
          referrerPolicy="no-referrer"
          draggable={false}
          className={IMG_BASE_CLASS}
        />

        {/* Soft expanding handshake ripple ring on active shake or inviting pulse */}
        {showMotionArcs && !prefersReducedMotion && pose === "handshake" && (
          <AnimatePresence>
            {(isShaking || isDraggingHand) ? (
              <motion.span
                key={`hs-ripple-${actionTick}-${isDraggingHand ? "drag" : "pump"}`}
                aria-hidden="true"
                initial={{ opacity: 0.7, scale: 0.65 }}
                animate={{ opacity: 0, scale: 1.55 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, repeat: isDraggingHand ? Infinity : 1, ease: "easeOut" }}
                className="pointer-events-none absolute left-[32.5%] top-[45.2%] w-[15%] aspect-square rounded-full border-2 border-[#e6192e]/70 z-10"
              />
            ) : handshakeInvite ? (
              <motion.span
                key="hs-invite-ring"
                aria-hidden="true"
                animate={{ opacity: [0.15, 0.55, 0.15], scale: [0.92, 1.18, 0.92] }}
                transition={{ duration: 2.0, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute left-[33.5%] top-[45.8%] w-[13%] aspect-square rounded-full border-2 border-rose-400/75 bg-rose-400/10 z-10"
              />
            ) : null}
          </AnimatePresence>
        )}

        <motion.img
          key={isDraggingHand ? "hs-hand-drag" : `hs-hand-${isShaking ? "shake" : "idle"}-${actionTick}`}
          src={assets.handshakeHand}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          animate={handshakeAnimate}
          transition={handshakeTransition}
          className={`${IMG_BASE_CLASS} origin-[39.8%_51.4%] z-20 will-change-transform`}
        />

        {/* Delicate vertical handshake motion arcs above & below hand during shake */}
        {showMotionArcs && !prefersReducedMotion && pose === "handshake" && (isShaking || isDraggingHand) && (
          <motion.svg
            key={`hs-arcs-${actionTick}`}
            viewBox="0 0 60 90"
            fill="none"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.85, 0.4, 0.85, 0] }}
            transition={{ duration: 1.25, ease: "easeInOut" }}
            className="pointer-events-none absolute left-[28.5%] top-[43.5%] w-[11%] h-[15%] z-20"
          >
            <path
              d="M36 16 C24 22, 20 30, 18 38"
              stroke="#e6192e"
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.7"
            />
            <path
              d="M18 54 C20 62, 24 70, 36 76"
              stroke="#e6192e"
              strokeWidth="2.8"
              strokeLinecap="round"
              opacity="0.7"
            />
          </motion.svg>
        )}

        {/* Direct interactive handshake grip zone over her outstretched hand */}
        {interactiveHand && pose === "handshake" && (
          <button
            type="button"
            aria-label="Shake Perry Matilda's hand"
            title="Click or drag up and down to shake hands"
            onClick={onHandClick}
            onPointerDown={onHandPointerDown}
            onPointerMove={onHandPointerMove}
            onPointerUp={onHandPointerUp}
            onPointerCancel={onHandPointerCancel}
            className="absolute left-[31%] top-[43%] w-[20%] h-[16%] rounded-full bg-transparent border-0 p-0 z-40 cursor-grab active:cursor-grabbing touch-none focus-visible:outline-2 focus-visible:outline-[#e6192e]"
          />
        )}
      </div>

      {/* Pose 4: Articulated guiding / presenting open left hand aiming toward form fields */}
      <div
        aria-hidden={pose !== "guide"}
        className={`absolute inset-0 transition-opacity duration-200 ease-out ${
          pose === "guide" ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <img
          src={assets.guideBase}
          alt="Perry Matilda guiding you to the form"
          referrerPolicy="no-referrer"
          draggable={false}
          className={IMG_BASE_CLASS}
        />
        <motion.img
          key={`guide-hand-${guideTarget}-${actionTick}`}
          src={assets.guideHand}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          animate={guideAnimate}
          transition={
            prefersReducedMotion || pose !== "guide"
              ? { duration: 0.25 }
              : {
                  duration: 1.85,
                  repeat: Infinity,
                  repeatDelay: 1.4,
                  ease: "easeInOut",
                }
          }
          className={`${IMG_BASE_CLASS} origin-[75.9%_46.7%] z-10 will-change-transform`}
        />
        <img
          src={assets.guideCuff}
          alt=""
          referrerPolicy="no-referrer"
          draggable={false}
          className={`${IMG_BASE_CLASS} z-20`}
        />
      </div>

      {/* Pose 5: Friendly phone call holding slim silver smartphone to right ear */}
      <div
        aria-hidden={pose !== "call"}
        className={`absolute inset-0 transition-opacity duration-200 ease-out ${
          pose === "call" ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <img
          src={assets.callBase}
          alt="Perry Matilda on a phone call"
          referrerPolicy="no-referrer"
          draggable={false}
          className={IMG_BASE_CLASS}
        />

        {/* Soft expanding ring pulse & acoustic wave arcs beside the phone */}
        {showMotionArcs && !prefersReducedMotion && pose === "call" && (
          <>
            {callState === "ringing" && (
              <motion.span
                key={`call-ring-${actionTick}`}
                aria-hidden="true"
                initial={{ opacity: 0.75, scale: 0.6 }}
                animate={{ opacity: [0.75, 0], scale: [0.6, 1.65] }}
                transition={{ duration: 1.05, repeat: Infinity, repeatDelay: 0.55, ease: "easeOut" }}
                className="pointer-events-none absolute left-[24%] top-[28.5%] w-[15%] aspect-square rounded-full border-2 border-[#e6192e]/75 z-10"
              />
            )}

            <motion.svg
              key={`call-waves-${callState}-${actionTick}`}
              viewBox="0 0 72 80"
              fill="none"
              aria-hidden="true"
              animate={
                callState === "ringing"
                  ? { opacity: [0.25, 1, 0.35, 1, 0.25], x: [0, -2.5, 0] }
                  : { opacity: [0.3, 0.8, 0.45, 0.75, 0.3] }
              }
              transition={
                callState === "ringing"
                  ? { duration: 0.78, repeat: Infinity, repeatDelay: 0.85, ease: "easeInOut" }
                  : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
              }
              className="pointer-events-none absolute left-[12.5%] top-[27%] w-[17%] h-[13%] z-20"
            >
              <path
                d="M52 24 C43 32, 43 48, 52 56"
                stroke={callState === "connected" ? "#059669" : "#e6192e"}
                strokeWidth="3.4"
                strokeLinecap="round"
              />
              <path
                d="M38 15 C24 27, 24 53, 38 65"
                stroke={callState === "connected" ? "#10b981" : "#f43f5e"}
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.8"
              />
              <path
                d="M24 8 C7 24, 7 56, 24 72"
                stroke={callState === "connected" ? "#34d399" : "#fb7185"}
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity="0.55"
              />
            </motion.svg>
          </>
        )}

        {/* Direct tap hitbox over her smartphone to trigger a fresh ring */}
        {interactiveCall && pose === "call" && (
          <button
            type="button"
            aria-label="Ring Perry Matilda's phone"
            title="Tap to ring phone"
            onClick={onCallPhoneClick}
            className="absolute left-[26%] top-[28%] w-[18%] h-[19%] rounded-full bg-transparent border-0 p-0 z-40 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#e6192e]"
          />
        )}
      </div>

      {/* Natural human closed-eyelid blink overlay aligned inside both glasses lenses */}
      <img
        src={assets.blinkEyes}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        draggable={false}
        className={`${IMG_BASE_CLASS} z-30 transition-opacity duration-[55ms] ${
          isBlinking ? "opacity-100" : "opacity-0"
        }`}
      />
    </motion.div>
  );
}
