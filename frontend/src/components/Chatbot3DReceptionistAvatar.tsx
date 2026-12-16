import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { computeChatbotCursorTargets } from "../../../shared/chatbotHelpers";
import PerryMatildaRig, {
  type PerryCallState,
  type PerryRigPose,
  type PerryWaveStyle,
} from "./PerryMatildaRig";

export type ChatbotAvatarMood = "idle" | "hi" | "handshake" | "call" | "bye" | "guide";

export interface Chatbot3DReceptionistAvatarProps {
  variant?: "launcher" | "concierge";
  frame?: "circle" | "portrait";
  isSpeaking?: boolean;
  isHovered?: boolean;
  mood?: ChatbotAvatarMood;
  callState?: PerryCallState;
  className?: string;
}

export default function Chatbot3DReceptionistAvatar({
  variant = "launcher",
  frame = "circle",
  isSpeaking = false,
  isHovered = false,
  mood = "idle",
  callState = "idle",
  className = "",
}: Chatbot3DReceptionistAvatarProps) {
  const prefersReducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [look, setLook] = useState({ x: 0, y: 0, rotate: 0 });
  const [actionTick, setActionTick] = useState(0);

  const isLauncher = variant === "launcher";

  const effectiveMood: ChatbotAvatarMood =
    mood !== "idle" ? mood : isHovered ? "hi" : "idle";

  useEffect(() => {
    if (
      effectiveMood === "hi" ||
      effectiveMood === "handshake" ||
      effectiveMood === "call" ||
      effectiveMood === "bye"
    ) {
      setActionTick((prev) => prev + 1);
    }
  }, [effectiveMood]);

  useEffect(() => {
    if (prefersReducedMotion || typeof window === "undefined") return;
    let rafId = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const el = rootRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const target = computeChatbotCursorTargets(
          e.clientX,
          e.clientY,
          cx,
          cy,
          window.innerWidth,
          window.innerHeight
        );
        const shiftLimit = isLauncher ? 2.6 : 1.8;
        setLook({
          x: target.nx * shiftLimit,
          y: target.ny * (shiftLimit * 0.6),
          rotate: target.nx * (isLauncher ? 3.5 : 2.5),
        });
      });
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion, isLauncher]);

  let rigPose: PerryRigPose = "laptop";
  let waveStyle: PerryWaveStyle = "hi";
  if (effectiveMood === "hi") {
    rigPose = "wave";
    waveStyle = "hi";
  } else if (effectiveMood === "bye") {
    rigPose = "wave";
    waveStyle = "bye";
  } else if (effectiveMood === "handshake") {
    rigPose = "handshake";
  } else if (effectiveMood === "call") {
    rigPose = "call";
  } else if (effectiveMood === "guide") {
    rigPose = "guide";
  } else if (isSpeaking) {
    rigPose = "laptop";
  }

  const isPortrait = frame === "portrait";

  const frameAnimate = prefersReducedMotion
    ? { y: 0, rotate: 0, scale: 1 }
    : isSpeaking
      ? { y: [0, -2.5, 0], rotate: [0, -1.5, 1.5, 0], scale: [1, 1.03, 1] }
      : effectiveMood === "handshake"
        ? { y: [0, -2.5, 2, -2, 1.5, 0], rotate: [0, 1.5, -1, 1, 0], scale: [1, 1.04, 1] }
        : effectiveMood === "call"
          ? callState === "ringing"
            ? { y: [0, -3, 0, -2, 0], rotate: [0, -3, 3, -2.2, 2, 0], scale: [1, 1.04, 1] }
            : { y: [0, -2, 0], rotate: [0, -1.2, 1, 0], scale: 1 }
          : effectiveMood === "hi"
            ? { y: [0, -4.5, 0, -2, 0], rotate: [0, -2.5, 2.5, -1, 0], scale: [1, 1.04, 1] }
            : effectiveMood === "bye"
              ? { y: [0, -3, 0], rotate: [0, 3, -2.5, 2, 0], scale: [1, 0.99, 1] }
              : isLauncher
                ? { y: [0, -3, 0], rotate: 0, scale: 1 }
                : { y: 0, rotate: 0, scale: 1 };

  const frameTransition = prefersReducedMotion
    ? { duration: 0 }
    : isSpeaking
      ? { duration: 0.78, repeat: Infinity, ease: "easeInOut" as const }
      : effectiveMood === "handshake"
        ? { duration: 1.25, ease: "easeInOut" as const }
        : effectiveMood === "call"
          ? callState === "ringing"
            ? { duration: 0.78, repeat: Infinity, repeatDelay: 0.85, ease: "easeInOut" as const }
            : { duration: 2.6, repeat: Infinity, ease: "easeInOut" as const }
          : effectiveMood === "hi" || effectiveMood === "bye"
            ? { duration: 0.9, ease: [0.22, 1, 0.36, 1] as const }
            : isLauncher
              ? { duration: 3.4, repeat: Infinity, ease: "easeInOut" as const }
              : { duration: 0.25 };

  return (
    <motion.div
      ref={rootRef}
      animate={frameAnimate}
      transition={frameTransition}
      data-testid={`chatbot-avatar-${variant}`}
      data-avatar-pose={rigPose}
      className={`relative w-full h-full ${
        isPortrait ? "rounded-[28px]" : "rounded-full"
      } overflow-hidden bg-white select-none ${
        isLauncher
          ? "ring-[3px] ring-white shadow-[0_16px_38px_-6px_rgba(217,27,44,0.42),0_4px_14px_rgba(15,23,42,0.16)]"
          : "ring-2 ring-white/95 shadow-[0_4px_14px_rgba(127,16,32,0.28)]"
      } ${className}`}
    >
      {/* Subtle warm rose tint behind the blended character */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,#ffffff_36%,#ffe4e8_100%)]"
      />

      {imgFailed ? (
        <span className="relative z-10 w-full h-full flex items-center justify-center font-black tracking-tight text-[#d91b2c] text-lg">
          PM
        </span>
      ) : (
        <motion.div
          animate={
            prefersReducedMotion
              ? { x: 0, y: 0, rotate: 0 }
              : { x: look.x, y: look.y, rotate: look.rotate }
          }
          transition={{ type: "spring", stiffness: 220, damping: 24 }}
          className="relative z-10 w-full h-full mix-blend-multiply"
        >
          <div
            className={`absolute left-1/2 -translate-x-1/2 ${
              isPortrait
                ? "w-[132%] -top-[6%]"
                : isLauncher
                  ? "w-[116%] -top-[5%]"
                  : "w-[126%] -top-[9%]"
            }`}
          >
            <PerryMatildaRig
              pose={rigPose}
              waveStyle={waveStyle}
              callState={callState}
              actionTick={actionTick}
              isShaking={effectiveMood === "handshake"}
              isTyping={isSpeaking}
              showMotionArcs={isPortrait}
              enableBlink={true}
              onError={() => setImgFailed(true)}
              className="w-full"
            />
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
