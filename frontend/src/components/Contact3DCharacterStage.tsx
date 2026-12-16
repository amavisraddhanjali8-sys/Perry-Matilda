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
import { FiCheck, FiCompass, FiPhoneCall, FiSmile } from "react-icons/fi";
import { MdWavingHand } from "react-icons/md";
import {
  PERRY_GUIDE_STEPS,
  getNextPose,
  type CharacterPoseId,
  type PerryContactField,
  type PerryGuideField,
  type PerryMood,
} from "../utils/contactShowcaseHelpers";
import PerryMatildaRig, { type PerryRigPose, type PerryWaveStyle } from "./PerryMatildaRig";

export interface Contact3DCharacterStageProps {
  pose?: CharacterPoseId;
  onChangePose?: (next: CharacterPoseId) => void;
  mood?: PerryMood;
  activeField?: PerryContactField;
  guideStepIndex?: number;
  visitorName?: string;
  errorHint?: string;
  completedSteps?: Record<PerryGuideField, boolean>;
  onSayHi?: () => void;
  onShakeHands?: () => void;
  onGuideNext?: () => void;
  onSayBye?: () => void;
  onFocusStep?: (field: PerryGuideField) => void;
  compact?: boolean;
}

interface SpeechBubbleCopy {
  badge: string;
  text: string;
  showSteps: boolean;
}

function getFirstName(raw?: string): string {
  const cleaned = (raw || "").trim().split(/\s+/)[0] || "";
  return cleaned.length >= 2 && cleaned.length <= 24 ? cleaned : "";
}

function resolveSpeechCopy(
  mood: PerryMood,
  activeField: PerryContactField,
  guideStepIndex: number,
  visitorName: string | undefined,
  errorHint: string | undefined,
  handshakeCompleted: boolean
): SpeechBubbleCopy {
  const first = getFirstName(visitorName);
  const greetingName = first ? `, ${first}` : "";

  if (mood === "handshake") {
    if (handshakeCompleted) {
      return {
        badge: "Nice to Meet You",
        text: `Great handshake${greetingName}! I'm Perry Matilda — how can I help you today?`,
        showSteps: false,
      };
    }
    return {
      badge: "Shake Hands",
      text: `Pleasure to meet you${greetingName}! Tap or drag my hand up and down to shake.`,
      showSteps: false,
    };
  }

  if (mood === "call") {
    return {
      badge: "On a Call",
      text: `Ready to talk${greetingName}! Use our phone number below or drop a message for a quick callback.`,
      showSteps: false,
    };
  }

  if (mood === "bye") {
    return {
      badge: "Goodbye",
      text: `Goodbye${greetingName}! Thanks for stopping by — wave anytime you need help.`,
      showSteps: false,
    };
  }

  if (mood === "sent") {
    return {
      badge: "Message Sent · See You Soon",
      text: `Thanks${greetingName}! I've passed your message along and will reply soon. Goodbye for now!`,
      showSteps: false,
    };
  }

  if (mood === "error") {
    return {
      badge: "Quick Check",
      text: errorHint || "Almost there — please fill in the highlighted field and try again.",
      showSteps: true,
    };
  }

  if (mood === "ready") {
    return {
      badge: "All Set",
      text: `Looking great${greetingName}! Click Send Message whenever you're ready.`,
      showSteps: true,
    };
  }

  if (mood === "guide" || mood === "typing") {
    const matchedStep =
      activeField !== "none"
        ? PERRY_GUIDE_STEPS.find((step) => step.id === activeField)
        : PERRY_GUIDE_STEPS[
            ((guideStepIndex % PERRY_GUIDE_STEPS.length) + PERRY_GUIDE_STEPS.length) %
              PERRY_GUIDE_STEPS.length
          ];
    const step = matchedStep || PERRY_GUIDE_STEPS[0];
    return {
      badge: step.title,
      text: step.message,
      showSteps: true,
    };
  }

  return {
    badge: "Saying Hi",
    text: first
      ? `Hi${greetingName}! I'm Perry Matilda — shake my hand or tap Guide Me for quick steps.`
      : "Hi there! I'm Perry Matilda — wave, shake hands, or start typing and I'll guide you.",
    showSteps: false,
  };
}

function moodToRigPose(mood: PerryMood): { pose: PerryRigPose; waveStyle: PerryWaveStyle } {
  if (mood === "handshake") return { pose: "handshake", waveStyle: "hi" };
  if (mood === "call") return { pose: "call", waveStyle: "hi" };
  if (mood === "bye") return { pose: "wave", waveStyle: "bye" };
  if (mood === "sent") return { pose: "wave", waveStyle: "celebrate" };
  if (mood === "hi") return { pose: "wave", waveStyle: "hi" };
  if (mood === "guide" || mood === "ready") return { pose: "guide", waveStyle: "hi" };
  return { pose: "laptop", waveStyle: "hi" };
}

export default function Contact3DCharacterStage({
  pose = "handshake",
  onChangePose,
  mood: controlledMood,
  activeField = "none",
  guideStepIndex = 0,
  visitorName,
  errorHint,
  completedSteps = { name: false, email: false, message: false },
  onSayHi,
  onShakeHands,
  onGuideNext,
  onSayBye,
  onFocusStep,
  compact = false,
}: Contact3DCharacterStageProps) {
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

  const [internalMood, setInternalMood] = useState<PerryMood>("hi");
  const [internalStep, setInternalStep] = useState(0);
  const [actionTick, setActionTick] = useState(0);
  const [isShaking, setIsShaking] = useState(false);
  const [isDraggingHand, setIsDraggingHand] = useState(false);
  const [handshakeOffsetPct, setHandshakeOffsetPct] = useState(0);
  const [handshakeCompleted, setHandshakeCompleted] = useState(false);
  const [happyBlink, setHappyBlink] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0, shiftX: 0 });

  const mood = controlledMood ?? internalMood;
  const effectiveStepIndex = controlledMood ? guideStepIndex : internalStep;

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

  const pulseHappyBlink = useCallback((durationMs = 240) => {
    if (prefersReducedMotion || typeof window === "undefined") return;
    if (blinkTimerRef.current !== null) window.clearTimeout(blinkTimerRef.current);
    setHappyBlink(true);
    blinkTimerRef.current = window.setTimeout(() => {
      setHappyBlink(false);
      blinkTimerRef.current = null;
    }, durationMs);
  }, [prefersReducedMotion]);

  const runHandshakeBurst = useCallback(
    (markComplete = true) => {
      if (typeof window !== "undefined" && shakeTimerRef.current !== null) {
        window.clearTimeout(shakeTimerRef.current);
      }
      setActionTick((prev) => prev + 1);
      setIsShaking(true);
      pulseHappyBlink(210);
      if (typeof window !== "undefined") {
        shakeTimerRef.current = window.setTimeout(() => {
          setIsShaking(false);
          if (markComplete) setHandshakeCompleted(true);
          shakeTimerRef.current = null;
        }, 1340);
      }
    },
    [pulseHappyBlink]
  );

  useEffect(() => {
    if (mood !== "handshake") {
      setIsShaking(false);
      setIsDraggingHand(false);
      setHandshakeOffsetPct(0);
      setHandshakeCompleted(false);
    }
    if (mood === "hi" || mood === "bye" || mood === "sent" || mood === "error") {
      setActionTick((prev) => prev + 1);
    }
    if (mood === "sent") {
      pulseHappyBlink(340);
    }
    if (mood === "handshake") {
      setHandshakeCompleted(false);
      runHandshakeBurst(false);
    }
  }, [mood, pulseHappyBlink, runHandshakeBurst]);

  const speech = resolveSpeechCopy(
    mood,
    activeField,
    effectiveStepIndex,
    visitorName,
    errorHint,
    handshakeCompleted
  );

  const triggerSayHi = () => {
    setActionTick((prev) => prev + 1);
    onChangePose?.("call");
    if (onSayHi) {
      onSayHi();
    } else {
      setInternalMood("hi");
    }
  };

  const triggerShakeHands = () => {
    onChangePose?.("handshake");
    if (mood === "handshake") {
      setHandshakeCompleted(true);
      runHandshakeBurst(true);
      return;
    }
    if (onShakeHands) {
      onShakeHands();
    } else {
      setInternalMood("handshake");
    }
  };

  const triggerGuide = () => {
    setActionTick((prev) => prev + 1);
    onChangePose?.("quote");
    if (onGuideNext) {
      onGuideNext();
    } else {
      setInternalMood("guide");
      setInternalStep((prev) => (prev + 1) % PERRY_GUIDE_STEPS.length);
    }
  };

  const triggerSayBye = () => {
    setActionTick((prev) => prev + 1);
    if (onSayBye) {
      onSayBye();
    } else {
      setInternalMood("bye");
    }
  };

  const handleCharacterActivate = () => {
    if (onChangePose) {
      onChangePose(getNextPose(pose));
    }
    if (mood === "bye") {
      triggerSayHi();
    } else if (mood === "hi") {
      triggerShakeHands();
    } else if (mood === "handshake") {
      setHandshakeCompleted(true);
      runHandshakeBurst(true);
    } else if (mood === "guide" || mood === "typing") {
      triggerGuide();
    } else {
      triggerSayHi();
    }
  };

  const handleCharacterKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleCharacterActivate();
    }
  };

  // Real-time interactive handshake grip dragging (click/tap OR drag up & down!)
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
    const rigHeight = rigWrapRef.current?.getBoundingClientRect().height || 460;
    const dyFromStart = e.clientY - drag.startY;
    if (Math.abs(dyFromStart) > 4) {
      drag.moved = true;
    }
    const pct = Math.max(-2.1, Math.min(2.1, (dyFromStart / rigHeight) * 100 * 0.85));
    setHandshakeOffsetPct(pct);

    const stepDy = e.clientY - drag.lastY;
    if (Math.abs(stepDy) >= 6) {
      const dir: -1 | 1 = stepDy > 0 ? 1 : -1;
      if (drag.lastDir !== 0 && dir !== drag.lastDir) {
        drag.reversals += 1;
        if (drag.reversals >= 2 && !handshakeCompleted) {
          setHandshakeCompleted(true);
          pulseHappyBlink(220);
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

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setTilt({
      rotateY: Math.max(-6.5, Math.min(6.5, nx * 6)),
      rotateX: Math.max(-3.5, Math.min(3.5, -ny * 3.5)),
      shiftX: Math.max(-5, Math.min(5, nx * 4.5)),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0, shiftX: 0 });
  };

  const { pose: rigPose, waveStyle } = moodToRigPose(mood);

  // Subtle gaze lean when focusing a specific field in the form on the right
  const fieldTiltX =
    activeField === "name" ? 2 : activeField === "message" ? -2.2 : 0;
  const fieldTiltY = activeField !== "none" ? 3.2 : 0;

  const dragBodyShiftY = isDraggingHand ? handshakeOffsetPct * 1.15 : 0;
  const dragBodyRotate = isDraggingHand ? handshakeOffsetPct * 0.65 : 0;

  // Secondary whole-body human physics (shoulders/head respond softly to arm gestures!)
  const bodyMotion = prefersReducedMotion
    ? { y: 0, rotate: 0, scale: 1, x: 0 }
    : mood === "handshake" && isDraggingHand
      ? {
          y: dragBodyShiftY,
          rotate: dragBodyRotate,
          scale: 1.03,
          x: tilt.shiftX + 2,
        }
      : mood === "handshake" && isShaking
        ? {
            y: [0, -3.5, 2.5, -3, 2.2, -1.8, 0.8, 0],
            rotate: [0, 1.3, -0.7, 1.15, -0.6, 0.8, -0.3, 0],
            scale: [1.01, 1.035, 1.02, 1.032, 1.02, 1.028, 1.02, 1.02],
            x: tilt.shiftX + 2,
          }
        : mood === "handshake"
          ? {
              y: 0,
              rotate: 0.6,
              scale: 1.02,
              x: tilt.shiftX + 2,
            }
          : mood === "hi"
            ? {
                y: [0, -7, 0, -3, 0],
                rotate: [0, -2.0, 1.4, -1.2, 0.6, 0],
                scale: [1, 1.018, 1],
                x: tilt.shiftX,
              }
            : mood === "bye"
              ? {
                  y: [0, -4, 0],
                  rotate: [0, 2.2, -1.6, 1.4, -0.6, 0],
                  scale: [1, 0.992, 1],
                  x: tilt.shiftX - 2,
                }
              : mood === "sent"
                ? {
                    y: [0, -10, 0, -5, 0],
                    rotate: [0, -2.2, 2.0, -1.2, 0],
                    scale: [1, 1.03, 1],
                    x: tilt.shiftX,
                  }
                : mood === "error"
                  ? {
                      y: 0,
                      rotate: [0, -2.4, 2.4, -1.4, 0.8, 0],
                      scale: 1,
                      x: tilt.shiftX,
                    }
                  : mood === "guide" || mood === "ready"
                    ? {
                        y: [0, -3, 0],
                        rotate: 1.6,
                        scale: 1.012,
                        x: tilt.shiftX + 5,
                      }
                    : {
                        y: 0,
                        rotate: 1.1,
                        scale: 1.008,
                        x: tilt.shiftX + 4,
                      };

  const isLoopingBody =
    !prefersReducedMotion && (mood === "guide" || mood === "ready");

  const glowIntensityClass =
    mood === "bye"
      ? "opacity-65 scale-95"
      : mood === "handshake" || mood === "call" || mood === "hi" || mood === "sent" || mood === "ready"
        ? "opacity-100 scale-105"
        : "opacity-90 scale-100";

  const activeFieldForSteps: PerryGuideField =
    activeField !== "none"
      ? activeField
      : PERRY_GUIDE_STEPS[
          ((effectiveStepIndex % PERRY_GUIDE_STEPS.length) + PERRY_GUIDE_STEPS.length) %
            PERRY_GUIDE_STEPS.length
        ]?.id || "name";

  const isGuideActive = mood === "guide" || mood === "typing" || mood === "ready";

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-testid="contact-character-stage"
      data-character-mood={mood}
      data-character-pose={rigPose}
      className="relative flex flex-col items-center justify-center w-full select-none [perspective:1000px]"
    >
      {/* Interactive Speech Bubble positioned cleanly above Perry Matilda */}
      <div className="w-full max-w-[376px] min-h-[86px] flex items-end justify-center mb-1 sm:mb-2 px-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${mood}-${activeField}-${effectiveStepIndex}-${handshakeCompleted}-${speech.text}`}
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="relative w-full rounded-2xl border border-rose-200/90 bg-white px-4 py-3 text-center shadow-[0_12px_30px_-14px_rgba(217,27,44,0.22),0_2px_8px_rgba(15,23,42,0.04)]"
          >
            <div className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold tracking-wide text-[#c81e2b]">
              {mood === "handshake" && (
                <motion.span
                  key={`hs-icon-${actionTick}`}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { y: [0, -2.5, 2.5, -2, 1.5, 0], rotate: [0, -8, 8, -5, 0] }
                  }
                  transition={{ duration: 0.95, ease: "easeInOut" }}
                  className="inline-flex text-sm text-[#e6192e]"
                >
                  <FaRegHandshake aria-hidden="true" />
                </motion.span>
              )}
              {mood === "call" && (
                <FiPhoneCall aria-hidden="true" className="text-xs text-[#e6192e]" />
              )}
              {(mood === "hi" || mood === "bye" || mood === "sent") && (
                <motion.span
                  key={`hand-${actionTick}`}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { rotate: [0, 22, -14, 20, -10, 0] }
                  }
                  transition={{ duration: 0.9, ease: "easeInOut" }}
                  className="inline-flex origin-[70%_75%] text-sm text-[#e6192e]"
                >
                  <MdWavingHand aria-hidden="true" />
                </motion.span>
              )}
              <span>{speech.badge}</span>
            </div>
            <p className="mt-1 text-[13px] leading-snug font-medium text-slate-700 m-0">
              {speech.text}
            </p>

            {speech.showSteps && (
              <div className="mt-2.5 flex items-center justify-center gap-1.5 flex-wrap">
                {PERRY_GUIDE_STEPS.map((step) => {
                  const isDone = Boolean(completedSteps[step.id]);
                  const isCurrent = activeFieldForSteps === step.id && mood !== "ready";
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => onFocusStep?.(step.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border cursor-pointer transition-colors ${
                        isCurrent
                          ? "bg-[#e6192e] border-[#e6192e] text-white"
                          : isDone
                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                            : "bg-rose-50/70 border-rose-200/80 text-slate-600 hover:border-rose-300 hover:text-[#c81e2b]"
                      }`}
                    >
                      {isDone ? (
                        <FiCheck aria-hidden="true" className="text-[10px] stroke-[3]" />
                      ) : (
                        <span className="tabular-nums">{step.stepNumber}.</span>
                      )}
                      <span>{step.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Speech Bubble Pointer */}
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-3 w-3 rotate-45 border-r border-b border-rose-200/90 bg-white"
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Exact Perry Matilda 3D Character Rig over Soft Warm Rose Radial Halo */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleCharacterActivate}
        onKeyDown={handleCharacterKeyDown}
        aria-label="Interact with Perry Matilda to wave, shake hands, or get form instructions"
        className="group relative flex items-center justify-center bg-transparent p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e6192e] rounded-3xl"
      >
        {/* Soft Rose Glow matching the uploaded design mockup */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[52%] rounded-full transition-all duration-500 bg-[radial-gradient(ellipse_at_center,rgba(244,63,94,0.22)_0%,rgba(251,113,133,0.13)_38%,rgba(254,205,211,0.05)_60%,transparent_76%)] ${
            compact ? "w-[290px] h-[340px]" : "w-[320px] sm:w-[420px] h-[370px] sm:h-[480px]"
          } ${glowIntensityClass}`}
        />

        {/* Animated character wrapper carries mix-blend-multiply so pure white blends seamlessly into the white canvas & soft glow */}
        <motion.div
          ref={rigWrapRef}
          animate={{
            ...bodyMotion,
            rotateX: tilt.rotateX + fieldTiltX,
            rotateY: tilt.rotateY + fieldTiltY,
          }}
          transition={
            isLoopingBody
              ? {
                  y: { duration: 3.2, repeat: Infinity, ease: "easeInOut" },
                  rotate: { duration: 0.35, ease: "easeOut" },
                  scale: { duration: 0.35, ease: "easeOut" },
                  x: { type: "spring", stiffness: 220, damping: 24 },
                  rotateX: { type: "spring", stiffness: 200, damping: 24 },
                  rotateY: { type: "spring", stiffness: 200, damping: 24 },
                }
              : isDraggingHand
                ? {
                    type: "spring",
                    stiffness: 360,
                    damping: 26,
                  }
                : {
                    duration:
                      mood === "handshake" && isShaking
                        ? 1.32
                        : mood === "hi" || mood === "sent" || mood === "bye"
                          ? 0.95
                          : 0.4,
                    ease: [0.22, 1, 0.36, 1],
                    x: { type: "spring", stiffness: 220, damping: 24 },
                    rotateX: { type: "spring", stiffness: 200, damping: 24 },
                    rotateY: { type: "spring", stiffness: 200, damping: 24 },
                  }
          }
          className="relative z-10 mix-blend-multiply origin-bottom"
        >
          {imgFailed ? (
            <div className="w-[260px] h-[340px] rounded-full bg-rose-50 border border-rose-200 flex flex-col items-center justify-center text-[#d91b2c]">
              <span className="text-5xl font-black tracking-tight">PM</span>
              <span className="mt-2 text-xs font-semibold text-slate-600">Perry Matilda</span>
            </div>
          ) : (
            <PerryMatildaRig
              pose={rigPose}
              waveStyle={waveStyle}
              callState={mood === "call" ? "connected" : "idle"}
              actionTick={actionTick}
              isShaking={isShaking}
              isDraggingHand={isDraggingHand}
              handshakeOffsetPct={handshakeOffsetPct}
              handshakeInvite={mood === "handshake" && !isShaking && !isDraggingHand}
              guideTarget={activeField !== "none" ? activeField : activeFieldForSteps}
              isTyping={mood === "typing"}
              happyBlink={happyBlink}
              interactiveHand={mood === "handshake"}
              onHandClick={handleHandClick}
              onHandPointerDown={handleHandPointerDown}
              onHandPointerMove={handleHandPointerMove}
              onHandPointerUp={finishHandDrag}
              onHandPointerCancel={finishHandDrag}
              onError={() => setImgFailed(true)}
              className={
                compact
                  ? "w-[225px] sm:w-[270px]"
                  : "w-[250px] sm:w-[325px] lg:w-[368px]"
              }
            />
          )}
        </motion.div>
      </div>

      {/* Compact Interactive Action Controls: Say Hi · Shake Hands · Guide Me · Say Bye */}
      <div
        role="group"
        aria-label="Character interactions"
        className="mt-2 flex flex-wrap items-center justify-center gap-2"
      >
        <button
          type="button"
          onClick={triggerSayHi}
          aria-pressed={mood === "hi"}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-all ${
            mood === "hi"
              ? "bg-[#fdecef] border-rose-300 text-[#c81e2b] shadow-xs"
              : "bg-white border-slate-200 text-slate-600 hover:border-rose-200 hover:text-[#c81e2b]"
          }`}
        >
          <FiSmile aria-hidden="true" className="text-sm text-[#e6192e]" />
          <span>Say Hi</span>
        </button>

        <button
          type="button"
          onClick={triggerShakeHands}
          aria-pressed={mood === "handshake"}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-all ${
            mood === "handshake"
              ? "bg-[#fdecef] border-rose-300 text-[#c81e2b] shadow-xs"
              : "bg-white border-slate-200 text-slate-600 hover:border-rose-200 hover:text-[#c81e2b]"
          }`}
        >
          <FaRegHandshake aria-hidden="true" className="text-sm text-[#e6192e]" />
          <span>Shake Hands</span>
        </button>

        <button
          type="button"
          onClick={triggerGuide}
          aria-pressed={isGuideActive}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-all ${
            isGuideActive
              ? "bg-[#fdecef] border-rose-300 text-[#c81e2b] shadow-xs"
              : "bg-white border-slate-200 text-slate-600 hover:border-rose-200 hover:text-[#c81e2b]"
          }`}
        >
          <FiCompass aria-hidden="true" className="text-sm text-[#e6192e]" />
          <span>Guide Me</span>
        </button>

        <button
          type="button"
          onClick={triggerSayBye}
          aria-pressed={mood === "bye"}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-all ${
            mood === "bye"
              ? "bg-[#fdecef] border-rose-300 text-[#c81e2b] shadow-xs"
              : "bg-white border-slate-200 text-slate-600 hover:border-rose-200 hover:text-[#c81e2b]"
          }`}
        >
          <MdWavingHand aria-hidden="true" className="text-sm text-[#e6192e]" />
          <span>Say Bye</span>
        </button>
      </div>
    </div>
  );
}
