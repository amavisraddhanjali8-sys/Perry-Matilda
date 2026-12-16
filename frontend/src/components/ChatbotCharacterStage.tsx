import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FaRegHandshake } from "react-icons/fa";
import { FiCompass, FiPhoneCall, FiSmile } from "react-icons/fi";
import { MdWavingHand } from "react-icons/md";
import PerryMatildaRig, {
  type PerryCallState,
  type PerryRigPose,
  type PerryWaveStyle,
} from "./PerryMatildaRig";
import type { ChatbotAvatarMood } from "./Chatbot3DReceptionistAvatar";

export interface ChatbotCharacterStageProps {
  assistantName: string;
  mood: ChatbotAvatarMood;
  callState?: PerryCallState;
  isTyping?: boolean;
  isWaitingHuman?: boolean;
  gestureNonce?: number;
  variant?: "sidebar" | "inline";
  onSayHi: () => void;
  onShakeHands: () => void;
  onCall: () => void;
  onRingCall?: () => void;
  onSayBye: () => void;
  onHandshakeComplete?: () => void;
  onCloseInline?: () => void;
}

interface StageSpeechCopy {
  badge: string;
  text: string;
}

function resolveStageSpeech(
  assistantName: string,
  mood: ChatbotAvatarMood,
  callState: PerryCallState,
  isTyping: boolean,
  isWaitingHuman: boolean,
  handshakeCompleted: boolean
): StageSpeechCopy {
  if (mood === "handshake") {
    if (handshakeCompleted) {
      return {
        badge: "Nice to Meet You",
        text: `Great handshake! I'm ${assistantName} — how can I help you today?`,
      };
    }
    return {
      badge: "Shake Hands",
      text: "Pleasure to meet you! Tap or drag my hand up and down to shake.",
    };
  }

  if (mood === "call") {
    if (callState === "ringing") {
      return {
        badge: "Calling Desk",
        text: "Ringing our team now — tap Call Now to dial, or book a callback.",
      };
    }
    if (callState === "connected") {
      return {
        badge: "Ready to Talk",
        text: "Direct line is ready! Dial, message on WhatsApp, or leave your number.",
      };
    }
    return {
      badge: "Call Us",
      text: "Want to speak with our team? Tap Call Now or tap my phone to ring.",
    };
  }

  if (mood === "bye") {
    return {
      badge: "Goodbye",
      text: "Bye for now! Wave, shake hands, or call anytime you need help.",
    };
  }

  if (mood === "guide") {
    return {
      badge: "Guiding You",
      text: "Pick an open date and time slot on the right to book your visit.",
    };
  }

  if (isTyping) {
    return {
      badge: "Typing Reply",
      text: "One moment — putting together the best answer for you.",
    };
  }

  if (isWaitingHuman) {
    return {
      badge: "Connecting Team",
      text: "A specialist is joining shortly. You can also call us directly.",
    };
  }

  if (mood === "hi") {
    return {
      badge: "Saying Hi",
      text: `Hi there! I'm ${assistantName} — wave, shake my hand, or start a call.`,
    };
  }

  return {
    badge: assistantName,
    text: "Tap me to wave, shake hands, or call — or ask anything in chat.",
  };
}

function moodToRig(
  mood: ChatbotAvatarMood,
  isTyping: boolean
): { pose: PerryRigPose; waveStyle: PerryWaveStyle } {
  if (mood === "handshake") return { pose: "handshake", waveStyle: "hi" };
  if (mood === "call") return { pose: "call", waveStyle: "hi" };
  if (mood === "bye") return { pose: "wave", waveStyle: "bye" };
  if (mood === "guide") return { pose: "guide", waveStyle: "hi" };
  if (mood === "hi") return { pose: "wave", waveStyle: "hi" };
  if (isTyping) return { pose: "laptop", waveStyle: "hi" };
  return { pose: "laptop", waveStyle: "hi" };
}

export default function ChatbotCharacterStage({
  assistantName,
  mood,
  callState = "idle",
  isTyping = false,
  isWaitingHuman = false,
  gestureNonce = 0,
  variant = "sidebar",
  onSayHi,
  onShakeHands,
  onCall,
  onRingCall,
  onSayBye,
  onHandshakeComplete,
  onCloseInline,
}: ChatbotCharacterStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rigWrapRef = useRef<HTMLDivElement | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const blinkTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    lastDir: -1 | 0 | 1;
    lastY: number;
    reversals: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startY: 0,
    lastDir: 0,
    lastY: 0,
    reversals: 0,
    moved: false,
  });

  const [actionTick, setActionTick] = useState(0);
  const [isShaking, setIsShaking] = useState(false);
  const [isDraggingHand, setIsDraggingHand] = useState(false);
  const [handshakeOffsetPct, setHandshakeOffsetPct] = useState(0);
  const [handshakeCompleted, setHandshakeCompleted] = useState(false);
  const [happyBlink, setHappyBlink] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, shiftX: 0 });

  const isInline = variant === "inline";

  const clearTimers = useCallback(() => {
    if (typeof window === "undefined") return;
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    if (blinkTimerRef.current !== null) {
      window.clearTimeout(blinkTimerRef.current);
      blinkTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const pulseHappyBlink = useCallback(
    (durationMs = 220) => {
      if (prefersReducedMotion || typeof window === "undefined") return;
      if (blinkTimerRef.current !== null) window.clearTimeout(blinkTimerRef.current);
      setHappyBlink(true);
      blinkTimerRef.current = window.setTimeout(() => {
        setHappyBlink(false);
        blinkTimerRef.current = null;
      }, durationMs);
    },
    [prefersReducedMotion]
  );

  const runHandshakeBurst = useCallback(
    (markComplete: boolean) => {
      if (typeof window !== "undefined" && shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      setActionTick((prev) => prev + 1);
      setIsShaking(true);
      pulseHappyBlink(210);
      if (typeof window !== "undefined") {
        shakeTimerRef.current = window.setTimeout(() => {
          setIsShaking(false);
          if (markComplete) {
            setHandshakeCompleted(true);
            onHandshakeComplete?.();
          }
          shakeTimerRef.current = null;
        }, 1340);
      }
    },
    [onHandshakeComplete, pulseHappyBlink]
  );

  useEffect(() => {
    if (mood !== "handshake") {
      setIsShaking(false);
      setIsDraggingHand(false);
      setHandshakeOffsetPct(0);
      setHandshakeCompleted(false);
    }
    if (mood === "hi" || mood === "bye" || mood === "call" || mood === "guide") {
      setActionTick((prev) => prev + 1);
    }
    if (mood === "handshake") {
      setHandshakeCompleted(false);
      runHandshakeBurst(false);
    }
  }, [mood, gestureNonce, runHandshakeBurst]);

  const handleCharacterActivate = () => {
    if (mood === "bye" || mood === "idle") {
      onSayHi();
    } else if (mood === "hi" || mood === "guide") {
      onShakeHands();
    } else if (mood === "handshake") {
      setHandshakeCompleted(true);
      runHandshakeBurst(true);
    } else if (mood === "call") {
      setActionTick((prev) => prev + 1);
      if (onRingCall) {
        onRingCall();
      } else {
        onCall();
      }
    }
  };

  const handleCharacterKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCharacterActivate();
    }
  };

  // Real-time interactive handshake grip dragging (tap or drag up & down)
  const handleHandPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (prefersReducedMotion) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (shakeTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = null;
    }
    setIsShaking(false);
    setIsDraggingHand(true);
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      lastDir: 0,
      lastY: e.clientY,
      reversals: 0,
      moved: false,
    };
  };

  const handleHandPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const rigHeight = rigWrapRef.current?.getBoundingClientRect().height || 280;
    const dyFromStart = e.clientY - drag.startY;
    if (Math.abs(dyFromStart) > 4) {
      drag.moved = true;
    }
    const pct = Math.max(-2.1, Math.min(2.1, (dyFromStart / rigHeight) * 100 * 0.95));
    setHandshakeOffsetPct(pct);

    const stepDy = e.clientY - drag.lastY;
    if (Math.abs(stepDy) >= 5) {
      const dir: -1 | 1 = stepDy > 0 ? 1 : -1;
      if (drag.lastDir !== 0 && dir !== drag.lastDir) {
        drag.reversals += 1;
        if (drag.reversals >= 2 && !handshakeCompleted) {
          setHandshakeCompleted(true);
          pulseHappyBlink(220);
          onHandshakeComplete?.();
        }
      }
      drag.lastDir = dir;
      drag.lastY = e.clientY;
    }
  };

  const finishHandDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const wasMoved = drag.moved;
    const hadShakes = drag.reversals >= 1;
    drag.active = false;
    setIsDraggingHand(false);
    setHandshakeOffsetPct(0);
    if (hadShakes) {
      setHandshakeCompleted(true);
      pulseHappyBlink(220);
      onHandshakeComplete?.();
    } else if (!wasMoved) {
      setHandshakeCompleted(true);
      runHandshakeBurst(true);
    }
  };

  const handleHandClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (prefersReducedMotion || e.detail === 0) {
      setHandshakeCompleted(true);
      runHandshakeBurst(true);
    }
  };

  const handleCallPhoneClick = (e: ReactMouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setActionTick((prev) => prev + 1);
    if (onRingCall) {
      onRingCall();
    } else {
      onCall();
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || isInline || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({
      rotateY: Math.max(-6, Math.min(6, nx * 5.5)),
      rotateX: Math.max(-3.2, Math.min(3.2, -ny * 3)),
      shiftX: Math.max(-4, Math.min(4, nx * 3.5)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, shiftX: 0 });
  };

  const { pose: rigPose, waveStyle } = moodToRig(mood, isTyping);
  const speech = resolveStageSpeech(
    assistantName,
    mood,
    callState,
    isTyping,
    isWaitingHuman,
    handshakeCompleted
  );

  const dragBodyShiftY = isDraggingHand ? handshakeOffsetPct * 1.1 : 0;
  const dragBodyRotate = isDraggingHand ? handshakeOffsetPct * 0.65 : 0;

  const bodyMotion = prefersReducedMotion
    ? { y: 0, rotate: 0, scale: 1, x: 0 }
    : mood === "handshake" && isDraggingHand
      ? { y: dragBodyShiftY, rotate: dragBodyRotate, scale: 1.03, x: tilt.shiftX + 1.5 }
      : mood === "handshake" && isShaking
        ? {
            y: [0, -3.5, 2.5, -3, 2.2, -1.8, 0.8, 0],
            rotate: [0, 1.3, -0.7, 1.15, -0.6, 0.8, -0.3, 0],
            scale: [1.01, 1.035, 1.02, 1.032, 1.02, 1.028, 1.02, 1.02],
            x: tilt.shiftX + 1.5,
          }
        : mood === "call" && callState === "ringing"
          ? {
              y: [0, -3, 0, -2, 0],
              rotate: [0, -1.4, 1.2, -1, 0.7, 0],
              scale: 1.015,
              x: tilt.shiftX,
            }
          : mood === "hi"
            ? {
                y: [0, -6, 0, -2.5, 0],
                rotate: [0, -1.8, 1.3, -1, 0.5, 0],
                scale: [1, 1.018, 1],
                x: tilt.shiftX,
              }
            : mood === "bye"
              ? {
                  y: [0, -3.5, 0],
                  rotate: [0, 2, -1.4, 1.2, -0.5, 0],
                  scale: [1, 0.992, 1],
                  x: tilt.shiftX - 1.5,
                }
              : {
                  y: 0,
                  rotate: mood === "guide" ? 1.4 : 0,
                  scale: 1,
                  x: tilt.shiftX,
                };

  const hintText =
    mood === "handshake" && !handshakeCompleted
      ? "Drag or tap hand to shake"
      : mood === "call"
        ? "Tap phone to ring again"
        : "";

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-testid={`chatbot-character-stage-${variant}`}
      data-character-mood={mood}
      data-character-pose={rigPose}
      className={
        isInline
          ? "relative w-full rounded-2xl border border-rose-200/80 bg-white px-3 py-3 shadow-[0_10px_28px_-14px_rgba(217,27,44,0.22)] flex flex-col items-center gap-2 select-none"
          : "relative flex flex-col items-center justify-between w-full h-full px-4 pt-4 pb-3.5 bg-white select-none [perspective:1000px] overflow-hidden"
      }
    >
      {isInline && onCloseInline && (
        <button
          type="button"
          onClick={onCloseInline}
          aria-label="Hide character stage"
          className="absolute top-2 right-2.5 text-[11px] font-semibold text-slate-400 hover:text-[#c81e2b] bg-transparent border-0 cursor-pointer px-1.5 py-0.5"
        >
          Hide
        </button>
      )}

      {/* Animated Speech Bubble */}
      <div
        className={`w-full flex items-end justify-center ${
          isInline ? "min-h-[58px] pr-6" : "min-h-[82px]"
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={`${mood}-${callState}-${isTyping}-${handshakeCompleted}-${speech.text}`}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -5, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="relative w-full rounded-2xl border border-rose-200/90 bg-white px-3 py-2 text-center shadow-[0_10px_24px_-12px_rgba(217,27,44,0.22)]"
          >
            <div className="inline-flex items-center justify-center gap-1 text-[10.5px] font-bold tracking-wide text-[#c81e2b]">
              {mood === "handshake" && (
                <FaRegHandshake aria-hidden="true" className="text-xs text-[#e6192e]" />
              )}
              {mood === "call" && (
                <FiPhoneCall
                  aria-hidden="true"
                  className={`text-[11px] ${
                    callState === "connected" ? "text-emerald-600" : "text-[#e6192e]"
                  }`}
                />
              )}
              {(mood === "hi" || mood === "bye") && (
                <MdWavingHand aria-hidden="true" className="text-xs text-[#e6192e]" />
              )}
              {mood === "guide" && (
                <FiCompass aria-hidden="true" className="text-[11px] text-[#e6192e]" />
              )}
              <span>{speech.badge}</span>
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug font-medium text-slate-700 m-0">
              {speech.text}
            </p>
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-2.5 w-2.5 rotate-45 border-r border-b border-rose-200/90 bg-white"
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Articulated Perry Matilda 3D Character over Soft Warm Rose Radial Halo */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleCharacterActivate}
        onKeyDown={handleCharacterKeyDown}
        aria-label={`Interact with ${assistantName} to wave, shake hands, or ring her phone`}
        className={`relative flex items-center justify-center bg-transparent p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e6192e] rounded-2xl ${
          isInline ? "my-0.5" : "flex-1 w-full min-h-0 my-1"
        }`}
      >
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[52%] rounded-full transition-all duration-500 ${
            mood === "call" && callState === "connected"
              ? "bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.18)_0%,rgba(244,63,94,0.12)_42%,transparent_74%)]"
              : "bg-[radial-gradient(ellipse_at_center,rgba(244,63,94,0.22)_0%,rgba(251,113,133,0.12)_40%,transparent_74%)]"
          } ${isInline ? "w-[175px] h-[190px]" : "w-[235px] h-[290px]"} ${
            mood === "bye" ? "opacity-65 scale-95" : "opacity-100 scale-100"
          }`}
        />

        <motion.div
          ref={rigWrapRef}
          animate={{
            ...bodyMotion,
            rotateX: tilt.rotateX,
            rotateY: tilt.rotateY,
          }}
          transition={
            isDraggingHand
              ? { type: "spring", stiffness: 360, damping: 26 }
              : {
                  duration:
                    mood === "handshake" && isShaking
                      ? 1.32
                      : mood === "hi" || mood === "bye"
                        ? 0.9
                        : 0.38,
                  ease: [0.22, 1, 0.36, 1],
                  x: { type: "spring", stiffness: 220, damping: 24 },
                  rotateX: { type: "spring", stiffness: 200, damping: 24 },
                  rotateY: { type: "spring", stiffness: 200, damping: 24 },
                }
          }
          className={`relative z-10 mix-blend-multiply origin-bottom ${
            isInline ? "" : "h-full flex items-center justify-center"
          }`}
        >
          {imgFailed ? (
            <div className="w-[140px] h-[186px] rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-[#d91b2c] text-3xl font-black">
              PM
            </div>
          ) : (
            <PerryMatildaRig
              pose={rigPose}
              waveStyle={waveStyle}
              callState={callState}
              actionTick={actionTick}
              isShaking={isShaking}
              isDraggingHand={isDraggingHand}
              handshakeOffsetPct={handshakeOffsetPct}
              handshakeInvite={mood === "handshake" && !isShaking && !isDraggingHand}
              guideTarget="none"
              isTyping={isTyping}
              happyBlink={happyBlink}
              interactiveHand={mood === "handshake"}
              interactiveCall={mood === "call"}
              onHandClick={handleHandClick}
              onHandPointerDown={handleHandPointerDown}
              onHandPointerMove={handleHandPointerMove}
              onHandPointerUp={finishHandDrag}
              onHandPointerCancel={finishHandDrag}
              onCallPhoneClick={handleCallPhoneClick}
              onError={() => setImgFailed(true)}
              className={
                isInline ? "w-[138px]" : "h-full max-h-[296px] w-auto max-w-[222px]"
              }
            />
          )}
        </motion.div>
      </div>

      {/* Subtle Interaction Hint */}
      <div className={`text-center ${isInline ? "min-h-[14px]" : "min-h-[16px] mb-1.5"}`}>
        {hintText && (
          <span className="text-[10.5px] font-semibold text-[#c81e2b]/85 tracking-wide">
            {hintText}
          </span>
        )}
      </div>

      {/* Human Interaction Gesture Controls: Hi · Shake · Call · Bye */}
      <div
        role="group"
        aria-label="Character interactions"
        className={
          isInline
            ? "flex flex-wrap items-center justify-center gap-1.5 w-full"
            : "grid grid-cols-2 gap-1.5 w-full shrink-0"
        }
      >
        <button
          type="button"
          onClick={onSayHi}
          aria-pressed={mood === "hi"}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold border cursor-pointer transition-all whitespace-nowrap ${
            mood === "hi"
              ? "bg-[#fdecef] border-rose-300 text-[#c81e2b] shadow-xs"
              : "bg-white border-slate-200 text-slate-600 hover:border-rose-200 hover:text-[#c81e2b]"
          }`}
        >
          <FiSmile aria-hidden="true" className="text-xs text-[#e6192e] shrink-0" />
          <span>Say Hi</span>
        </button>

        <button
          type="button"
          onClick={onShakeHands}
          aria-pressed={mood === "handshake"}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold border cursor-pointer transition-all whitespace-nowrap ${
            mood === "handshake"
              ? "bg-[#fdecef] border-rose-300 text-[#c81e2b] shadow-xs"
              : "bg-white border-slate-200 text-slate-600 hover:border-rose-200 hover:text-[#c81e2b]"
          }`}
        >
          <FaRegHandshake aria-hidden="true" className="text-xs text-[#e6192e] shrink-0" />
          <span>Shake</span>
        </button>

        <button
          type="button"
          onClick={onCall}
          aria-pressed={mood === "call"}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold border cursor-pointer transition-all whitespace-nowrap ${
            mood === "call"
              ? callState === "connected"
                ? "bg-emerald-50 border-emerald-300 text-emerald-700 shadow-xs"
                : "bg-[#fdecef] border-rose-300 text-[#c81e2b] shadow-xs"
              : "bg-white border-slate-200 text-slate-600 hover:border-rose-200 hover:text-[#c81e2b]"
          }`}
        >
          <FiPhoneCall
            aria-hidden="true"
            className={`text-xs shrink-0 ${
              mood === "call" && callState === "connected"
                ? "text-emerald-600"
                : "text-[#e6192e]"
            }`}
          />
          <span>Call</span>
        </button>

        <button
          type="button"
          onClick={onSayBye}
          aria-pressed={mood === "bye"}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold border cursor-pointer transition-all whitespace-nowrap ${
            mood === "bye"
              ? "bg-[#fdecef] border-rose-300 text-[#c81e2b] shadow-xs"
              : "bg-white border-slate-200 text-slate-600 hover:border-rose-200 hover:text-[#c81e2b]"
          }`}
        >
          <MdWavingHand aria-hidden="true" className="text-xs text-[#e6192e] shrink-0" />
          <span>Say Bye</span>
        </button>
      </div>
    </div>
  );
}
