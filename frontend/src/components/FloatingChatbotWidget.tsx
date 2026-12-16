import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type TouchEvent as ReactTouchEvent } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiCopy,
  FiHeadphones,
  FiPaperclip,
  FiPhone,
  FiPhoneCall,
  FiPhoneOff,
  FiSend,
  FiSmartphone,
  FiSmile,
  FiStar,
  FiX,
} from "react-icons/fi";
import { FaRegHandshake, FaWhatsapp } from "react-icons/fa";
import { MdWavingHand } from "react-icons/md";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { useSiteSettings } from "../Context/SiteSettingsContext";
import { useSiteVisitSlots } from "../Context/SiteVisitSlotContext";
import { buildSignupRedirectUrl } from "../utils/authHelpers";
import { buildTelHref } from "../utils/contactShowcaseHelpers";
import { detectVerticalSwipeDown } from "../utils/touchGestureHelpers";
import { DEFAULT_SITE_CONTACT_SETTINGS } from "../../../shared/footerConsultationHelpers";
import {
  DEFAULT_CHATBOT_CONFIG,
  buildSmsHref,
  buildWhatsAppChatUrl,
  formatChatTimestamp,
  type ChatAttachmentItem,
  type LeadDataFields,
  type PublicChatbotConfig,
  type SupportedLanguage,
} from "../../../shared/chatbotHelpers";
import {
  computeNextOpenSlot,
  evaluateBookingSubmitState,
  mergeCalendarCellsWithLocalState,
  mergeSlotsWithLocalState,
} from "../utils/siteVisitLocalStoreHelpers";
import {
  buildMonthlySiteVisitCalendar,
  createDefaultSiteVisitSchedule,
  formatIsoDateLocal,
  formatMonthHeading,
  getManagedSiteVisitDates,
  getMonthKeyFromDate,
  shiftMonthKey,
  type MonthlyCalendarCell,
  type SiteVisitBooking,
  type SiteVisitScheduleConfig,
  type SlotAvailabilityItem,
} from "../../../shared/siteVisitSchedulerHelpers";

import Chatbot3DReceptionistAvatar, {
  type ChatbotAvatarMood,
} from "./Chatbot3DReceptionistAvatar";
import ChatbotCharacterStage from "./ChatbotCharacterStage";
import type { PerryCallState } from "./PerryMatildaRig";

interface ChatMessageItem {
  id: string;
  role: "assistant" | "user" | "admin" | "system";
  senderName?: string;
  text: string;
  timestamp: string;
  intent?: string;
  source?: string;
  quickReplies?: string[];
  followUpSuggestions?: string[];
  attachments?: ChatAttachmentItem[];
  whatsappUrl?: string;
  smsUrl?: string;
  suggestSiteVisit?: boolean;
  suggestQuote?: boolean;
  suggestHandover?: boolean;
}

interface StoredSessionState {
  sessionId: string;
  sessionToken: string;
  language: SupportedLanguage;
}

const SESSION_STORAGE_KEY = "innoassist_session";

function loadStoredSession(): StoredSessionState | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSessionState>;
    if (parsed.sessionId && parsed.sessionToken) {
      return {
        sessionId: parsed.sessionId,
        sessionToken: parsed.sessionToken,
        language:
          parsed.language === "si" || parsed.language === "ta" || parsed.language === "en"
            ? parsed.language
            : "en",
      };
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveStoredSession(state: StoredSessionState): void {
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: "EN",
  si: "සිං",
  ta: "தமிழ்",
};

const CHATBOT_VISIT_WIDGET_ID = "floating-chatbot-visit";

export default function FloatingChatbotWidget() {
  const { isLoggedIn } = useAuth();
  const { contactSettings } = useSiteSettings();
  const {
    state: localSlotState,
    setWidgetSelection,
    clearWidgetSelection,
    reserveSlotAndNotify,
  } = useSiteVisitSlots();
  const [isOpen, setIsOpen] = useState(false);
  const [launcherHovered, setLauncherHovered] = useState(false);
  const [launcherPreviewMood, setLauncherPreviewMood] = useState<ChatbotAvatarMood>("idle");
  const [panelHovered, setPanelHovered] = useState(false);
  const [avatarMood, setAvatarMood] = useState<ChatbotAvatarMood>("idle");
  const [callState, setCallState] = useState<PerryCallState>("idle");
  const [gestureNonce, setGestureNonce] = useState(0);
  const [mobileStageOpen, setMobileStageOpen] = useState(false);
  const [farewellVisible, setFarewellVisible] = useState(false);
  const [tab, setTab] = useState<"chat" | "call" | "visit">("chat");
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);
  const [cbName, setCbName] = useState("");
  const [cbPhone, setCbPhone] = useState("");
  const [cbEmail, setCbEmail] = useState("");
  const [cbNote, setCbNote] = useState("");
  const [cbSubmitting, setCbSubmitting] = useState(false);
  const [cbError, setCbError] = useState("");
  const [cbDone, setCbDone] = useState<string | null>(null);
  const [requestDraft, setRequestDraft] = useState("");
  const initialSession = useMemo(() => loadStoredSession(), []);
  const [config, setConfig] = useState<PublicChatbotConfig>(DEFAULT_CHATBOT_CONFIG);
  const [language, setLanguage] = useState<SupportedLanguage>(initialSession?.language || "en");
  const [sessionId, setSessionId] = useState<string>(initialSession?.sessionId || "");
  const [sessionToken, setSessionToken] = useState<string>(initialSession?.sessionToken || "");
  const [supportMode, setSupportMode] = useState<"ai" | "waiting_human" | "human" | "resolved">("ai");
  const [assignedAdminName, setAssignedAdminName] = useState<string>("");
  const [collectedLead, setCollectedLead] = useState<LeadDataFields>({});
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachmentItem[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [submittedRating, setSubmittedRating] = useState<number | null>(null);
  const [submittingRating, setSubmittingRating] = useState(false);

  const [messages, setMessages] = useState<ChatMessageItem[]>(() => [
    {
      id: "welcome-1",
      role: "assistant",
      text:
        DEFAULT_CHATBOT_CONFIG.localizedWelcome[initialSession?.language || "en"] ||
        DEFAULT_CHATBOT_CONFIG.welcomeMessage,
      timestamp: formatChatTimestamp(new Date()),
      quickReplies: DEFAULT_CHATBOT_CONFIG.quickPrompts,
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [sending, setSending] = useState(false);

  // Dynamic Site Visit Tab State synced with Admin Schedule
  const todayIso = formatIsoDateLocal(new Date());
  const currentMonthKey = getMonthKeyFromDate(todayIso);
  const initialQuickDate =
    getManagedSiteVisitDates(createDefaultSiteVisitSchedule(), [], 4)[0]?.date ||
    todayIso;
  const [visitSchedule, setVisitSchedule] = useState<SiteVisitScheduleConfig>(() =>
    createDefaultSiteVisitSchedule()
  );
  const [quickMonth, setQuickMonth] = useState<string>(() =>
    getMonthKeyFromDate(initialQuickDate)
  );
  const [quickCalendarDays, setQuickCalendarDays] = useState<MonthlyCalendarCell[]>(() =>
    buildMonthlySiteVisitCalendar(
      getMonthKeyFromDate(initialQuickDate),
      createDefaultSiteVisitSchedule(),
      [],
      todayIso
    )
  );
  const [quickDate, setQuickDate] = useState(initialQuickDate);
  const [quickSlots, setQuickSlots] = useState<SlotAvailabilityItem[]>([]);
  const [quickSlot, setQuickSlot] = useState("");
  const [quickName, setQuickName] = useState("");
  const [quickEmail, setQuickEmail] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [quickNote, setQuickNote] = useState("");
  const [quickError, setQuickError] = useState("");
  const [quickBookingDone, setQuickBookingDone] = useState<string | null>(null);
  const [quickSubmitting, setQuickSubmitting] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const sheetTouchRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const moodTimerRef = useRef<number | null>(null);
  const callTimerRef = useRef<number | null>(null);

  const clearMoodTimer = useCallback(() => {
    if (moodTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(moodTimerRef.current);
      moodTimerRef.current = null;
    }
  }, []);

  const clearCallTimer = useCallback(() => {
    if (callTimerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(callTimerRef.current);
      callTimerRef.current = null;
    }
  }, []);

  const triggerAvatarGesture = useCallback(
    (nextMood: ChatbotAvatarMood, durationMs = 2200) => {
      clearMoodTimer();
      setAvatarMood(nextMood);
      setGestureNonce((prev) => prev + 1);
      if (durationMs > 0 && typeof window !== "undefined") {
        moodTimerRef.current = window.setTimeout(() => {
          setAvatarMood("idle");
          moodTimerRef.current = null;
        }, durationMs);
      }
    },
    [clearMoodTimer]
  );

  const startHandshakeInteraction = useCallback(
    (expandMobile = false) => {
      clearMoodTimer();
      clearCallTimer();
      setCallState("idle");
      setFarewellVisible(false);
      setAvatarMood("handshake");
      setGestureNonce((prev) => prev + 1);
      if (expandMobile) {
        setMobileStageOpen(true);
      }
    },
    [clearCallTimer, clearMoodTimer]
  );

  const startCallInteraction = useCallback(
    (openCallTab = true) => {
      clearMoodTimer();
      clearCallTimer();
      setFarewellVisible(false);
      setShowRequestModal(false);
      setMobileStageOpen(false);
      if (openCallTab) {
        setTab("call");
      }
      setAvatarMood("call");
      setCallState("ringing");
      setGestureNonce((prev) => prev + 1);
      if (typeof window !== "undefined") {
        callTimerRef.current = window.setTimeout(() => {
          setCallState("connected");
          callTimerRef.current = null;
        }, 2100);
      }
    },
    [clearCallTimer, clearMoodTimer]
  );

  const endCallInteraction = useCallback(() => {
    clearCallTimer();
    setCallState("idle");
    setTab("chat");
    triggerAvatarGesture("bye", 2200);
  }, [clearCallTimer, triggerAvatarGesture]);

  const openChatbot = useCallback(() => {
    clearMoodTimer();
    clearCallTimer();
    setFarewellVisible(false);
    setLauncherHovered(false);
    setLauncherPreviewMood("idle");
    setCallState("idle");
    setAvatarMood("hi");
    setGestureNonce((prev) => prev + 1);
    setIsOpen(true);
    if (typeof window !== "undefined") {
      moodTimerRef.current = window.setTimeout(() => {
        setAvatarMood("idle");
        moodTimerRef.current = null;
      }, 2400);
    }
  }, [clearCallTimer, clearMoodTimer]);

  const openChatbotWithHandshake = useCallback(() => {
    setLauncherHovered(false);
    setLauncherPreviewMood("idle");
    setTab("chat");
    setIsOpen(true);
    startHandshakeInteraction(true);
  }, [startHandshakeInteraction]);

  const openChatbotWithCall = useCallback(() => {
    setLauncherHovered(false);
    setLauncherPreviewMood("idle");
    setIsOpen(true);
    startCallInteraction(true);
  }, [startCallInteraction]);

  const closeChatbot = useCallback(() => {
    clearMoodTimer();
    clearCallTimer();
    setShowRequestModal(false);
    setMobileStageOpen(false);
    setCallState("idle");
    setIsOpen(false);
    setAvatarMood("bye");
    setFarewellVisible(true);
    if (typeof window !== "undefined") {
      moodTimerRef.current = window.setTimeout(() => {
        setFarewellVisible(false);
        setAvatarMood("idle");
        moodTimerRef.current = null;
      }, 3200);
    }
  }, [clearCallTimer, clearMoodTimer]);

  useEffect(
    () => () => {
      clearMoodTimer();
      clearCallTimer();
    },
    [clearCallTimer, clearMoodTimer]
  );

  const displayAssistantName = useMemo(() => {
    const raw = (config.assistantName || "").trim();
    if (!raw || raw.toUpperCase() === "INNOASSIST") return "Perry Matilda";
    return raw;
  }, [config.assistantName]);

  const hasCustomAccent = Boolean(
    config.accentColor &&
      config.accentColor.toUpperCase() !== "#0A74C9" &&
      config.accentColor.toUpperCase() !== "#E6192E"
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeChatbot();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeChatbot]);

  useEffect(() => {
    let active = true;
    AxiosConfig.get<{ config?: PublicChatbotConfig }>("/api/chatbot/config")
      .then((res) => {
        if (!active || !res.data?.config) return;
        const cfg = res.data.config;
        setConfig(cfg);
        setMessages((prev) =>
          prev.length === 1 && prev[0].id === "welcome-1"
            ? [
                {
                  ...prev[0],
                  text: cfg.localizedWelcome?.[language] || cfg.welcomeMessage,
                  quickReplies: cfg.quickPrompts,
                },
              ]
            : prev
        );
      })
      .catch(() => {
        // Keep defaults on transient network issues
      });
    return () => {
      active = false;
    };
  }, [language]);

  // Restore persisted conversation session on open/mount if sessionId & token exist
  useEffect(() => {
    if (!sessionId || !sessionToken) return;
    let active = true;
    AxiosConfig.get<{
      mode: "ai" | "waiting_human" | "human" | "resolved";
      language: SupportedLanguage;
      assignedAdminName?: string;
      collectedLead?: LeadDataFields;
      rating?: number | null;
      messages?: Array<{
        id: string;
        role: "user" | "assistant" | "admin" | "system";
        senderName?: string;
        text: string;
        intent?: string;
        source?: string;
        quickReplies?: string[];
        followUpSuggestions?: string[];
        attachments?: ChatAttachmentItem[];
        timestamp: string;
      }>;
    }>(`/api/chatbot/session/${encodeURIComponent(sessionId)}`, {
      headers: {
        "x-no-cache": "true",
        "x-chat-session-token": sessionToken,
      },
    })
      .then((res) => {
        if (!active || !res.data) return;
        setSupportMode(res.data.mode || "ai");
        setAssignedAdminName(res.data.assignedAdminName || "");
        if (res.data.collectedLead) setCollectedLead(res.data.collectedLead);
        if (typeof res.data.rating === "number") setSubmittedRating(res.data.rating);
        if (Array.isArray(res.data.messages) && res.data.messages.length > 0) {
          setMessages(
            res.data.messages.map((m) => ({
              id: m.id,
              role: m.role,
              senderName: m.senderName,
              text: m.text,
              timestamp: formatChatTimestamp(new Date(m.timestamp)),
              intent: m.intent,
              source: m.source,
              quickReplies: m.quickReplies,
              followUpSuggestions: m.followUpSuggestions,
              attachments: m.attachments,
            }))
          );
        }
      })
      .catch(() => {
        // Session may have expired past retention window
      });
    return () => {
      active = false;
    };
  }, [sessionId, sessionToken]);

  // Live Human Takeover Polling (fetches live admin replies every 4s when waiting/in human support)
  useEffect(() => {
    if (!isOpen || tab !== "chat" || !sessionId || !sessionToken) return;
    if (supportMode !== "waiting_human" && supportMode !== "human") return;
    const timer = window.setInterval(() => {
      AxiosConfig.get<{
        mode: "ai" | "waiting_human" | "human" | "resolved";
        assignedAdminName?: string;
        messages?: Array<{
          id: string;
          role: "user" | "assistant" | "admin" | "system";
          senderName?: string;
          text: string;
          intent?: string;
          source?: string;
          quickReplies?: string[];
          followUpSuggestions?: string[];
          attachments?: ChatAttachmentItem[];
          timestamp: string;
        }>;
      }>(`/api/chatbot/session/${encodeURIComponent(sessionId)}`, {
        headers: {
          "x-no-cache": "true",
          "x-chat-session-token": sessionToken,
        },
      })
        .then((res) => {
          if (!res.data) return;
          setSupportMode(res.data.mode || "ai");
          setAssignedAdminName(res.data.assignedAdminName || "");
          if (Array.isArray(res.data.messages) && res.data.messages.length > 0) {
            setMessages(
              res.data.messages.map((m) => ({
                id: m.id,
                role: m.role,
                senderName: m.senderName,
                text: m.text,
                timestamp: formatChatTimestamp(new Date(m.timestamp)),
                intent: m.intent,
                source: m.source,
                quickReplies: m.quickReplies,
                followUpSuggestions: m.followUpSuggestions,
                attachments: m.attachments,
              }))
            );
          }
        })
        .catch(() => null);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [isOpen, tab, sessionId, sessionToken, supportMode]);

  useEffect(() => {
    if (isOpen && tab === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, tab]);

  // Fetch initial open slot count when chat panel opens & update whenever quickDate/quickMonth changes
  useEffect(() => {
    if (!isOpen || !quickDate) return;
    AxiosConfig.get<{
      calendarDays?: MonthlyCalendarCell[];
      schedule?: SiteVisitScheduleConfig;
      slots?: SlotAvailabilityItem[];
    }>(
      `/api/site-visits/slots?date=${encodeURIComponent(quickDate)}&month=${encodeURIComponent(quickMonth)}`
    )
      .then((res) => {
        if (res.data?.schedule) {
          setVisitSchedule(res.data.schedule);
        }
        if (Array.isArray(res.data?.calendarDays) && res.data.calendarDays.length > 0) {
          setQuickCalendarDays(res.data.calendarDays);
        }
        const list = res.data?.slots || [];
        setQuickSlots(list);
        const firstOpen = list.find((s) => s.available)?.time || "";
        setQuickSlot((prev) =>
          list.some((s) => s.time === prev && s.available) ? prev : firstOpen
        );
      })
      .catch(() => {});
  }, [isOpen, tab, quickDate, quickMonth]);

  const mergedQuickCalendarDays = useMemo(
    () => mergeCalendarCellsWithLocalState(quickCalendarDays, localSlotState),
    [quickCalendarDays, localSlotState]
  );

  const mergedQuickSlots = useMemo(
    () =>
      mergeSlotsWithLocalState(
        quickSlots,
        quickDate,
        localSlotState,
        CHATBOT_VISIT_WIDGET_ID,
        quickSlot
      ),
    [quickSlots, quickDate, localSlotState, quickSlot]
  );

  useEffect(() => {
    const nextOpen = computeNextOpenSlot(mergedQuickSlots, quickSlot);
    if (nextOpen !== quickSlot) {
      setQuickSlot(nextOpen);
    }
  }, [mergedQuickSlots, quickSlot]);

  useEffect(() => {
    if (!isOpen || tab !== "visit") {
      clearWidgetSelection(CHATBOT_VISIT_WIDGET_ID);
    }
  }, [isOpen, tab, clearWidgetSelection]);

  const openSlotCount = useMemo(
    () => mergedQuickSlots.filter((s) => !s.disabled).length,
    [mergedQuickSlots]
  );

  const quickSubmitState = evaluateBookingSubmitState(
    mergedQuickSlots,
    quickSlot,
    quickSubmitting
  );

  if (!config.enabled) return null;

  const displayPhone = contactSettings.phone || DEFAULT_SITE_CONTACT_SETTINGS.phone;
  const displayHours =
    contactSettings.showroomHours || DEFAULT_SITE_CONTACT_SETTINGS.showroomHours || "Mon – Sat · 8:30 AM – 6:00 PM";
  const telHref = buildTelHref(displayPhone);
  const latestUserMessage =
    [...messages].reverse().find((m) => m.role === "user")?.text || inputValue;
  const globalWhatsappUrl = buildWhatsAppChatUrl(
    contactSettings.whatsapp,
    latestUserMessage,
    config.defaultWhatsappPrefix
  );

  const handleQuickSelectDate = (isoDate: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
    clearWidgetSelection(CHATBOT_VISIT_WIDGET_ID);
    setQuickDate(isoDate);
    setQuickMonth(getMonthKeyFromDate(isoDate));
  };

  const handleQuickSelectSlot = (slotTime: string) => {
    setQuickSlot(slotTime);
    setWidgetSelection(CHATBOT_VISIT_WIDGET_ID, quickDate, slotTime);
  };

  const handleQuickShiftMonth = (delta: number) => {
    const nextMonth = shiftMonthKey(quickMonth, delta);
    if (nextMonth < currentMonthKey) return;
    setQuickMonth(nextMonth);
    AxiosConfig.get<{
      calendarDays?: MonthlyCalendarCell[];
      selectedDate?: string;
      schedule?: SiteVisitScheduleConfig;
      slots?: SlotAvailabilityItem[];
    }>(`/api/site-visits/slots?month=${encodeURIComponent(nextMonth)}`)
      .then((res) => {
        if (res.data?.schedule) setVisitSchedule(res.data.schedule);
        if (Array.isArray(res.data?.calendarDays)) setQuickCalendarDays(res.data.calendarDays);
        if (res.data?.selectedDate) setQuickDate(res.data.selectedDate);
        if (Array.isArray(res.data?.slots)) {
          setQuickSlots(res.data.slots);
          setQuickSlot(res.data.slots.find((s) => s.available)?.time || "");
        }
      })
      .catch(() => {
        const fallbackDays = buildMonthlySiteVisitCalendar(nextMonth, visitSchedule, [], todayIso);
        setQuickCalendarDays(fallbackDays);
        const firstOpen =
          fallbackDays.find((c) => c.isCurrentMonth && !c.isPast && c.available)?.isoDate ||
          `${nextMonth}-01`;
        setQuickDate(firstOpen);
      });
  };

  const handleSwitchLanguage = (nextLang: SupportedLanguage) => {
    setLanguage(nextLang);
    if (sessionId && sessionToken) {
      saveStoredSession({ sessionId, sessionToken, language: nextLang });
    }
    setMessages((prev) =>
      prev.length === 1 && prev[0].id === "welcome-1"
        ? [
            {
              ...prev[0],
              text: config.localizedWelcome?.[nextLang] || config.welcomeMessage,
            },
          ]
        : prev
    );
  };

  const handleFileAttach = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError("");
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await AxiosConfig.post<{ attachment: ChatAttachmentItem }>(
        "/api/chatbot/upload",
        formData
      );
      if (res.data?.attachment) {
        setPendingAttachments((prev) => [...prev, res.data.attachment]);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not upload file (allowed: PDF, images, DWG, DXF, XLSX, DOC).";
      setUploadError(msg);
    } finally {
      setUploadingFile(false);
    }
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed =
      textToSend.trim() ||
      (pendingAttachments.length > 0
        ? `Attached file(s): ${pendingAttachments.map((a) => a.fileName).join(", ")}`
        : "");
    if (!trimmed || sending) return;

    const attachmentsToSend = [...pendingAttachments];
    setPendingAttachments([]);
    setUploadError("");

    const userMsg: ChatMessageItem = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: formatChatTimestamp(new Date()),
      attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setSending(true);

    const lowerTrimmed = trimmed.toLowerCase();
    if (/\b(shake|handshake|nice to meet)\b/.test(lowerTrimmed)) {
      startHandshakeInteraction(false);
    } else if (/\b(call|phone|ring|hotline|callback|call back)\b/.test(lowerTrimmed)) {
      startCallInteraction(false);
    } else if (/\b(bye|goodbye|see you)\b/.test(lowerTrimmed)) {
      clearCallTimer();
      setCallState("idle");
      triggerAvatarGesture("bye", 2600);
    } else if (/\b(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(lowerTrimmed)) {
      clearCallTimer();
      setCallState("idle");
      triggerAvatarGesture("hi", 2400);
    }

    try {
      const res = await AxiosConfig.post<{
        sessionId: string;
        sessionToken: string;
        reply: string;
        language: SupportedLanguage;
        intent?: string;
        source?: string;
        aiPaused?: boolean;
        mode?: "ai" | "waiting_human" | "human" | "resolved";
        quickReplies?: string[];
        followUpSuggestions?: string[];
        collectedLead?: LeadDataFields;
        suggestSiteVisit?: boolean;
        suggestQuote?: boolean;
        suggestHandover?: boolean;
        whatsappUrl?: string;
        smsHref?: string;
      }>("/api/chatbot/ask", {
        message: trimmed,
        sessionId: sessionId || undefined,
        sessionToken: sessionToken || undefined,
        language,
        attachments: attachmentsToSend.length > 0 ? attachmentsToSend : undefined,
      });

      if (res.data.sessionId && res.data.sessionToken) {
        setSessionId(res.data.sessionId);
        setSessionToken(res.data.sessionToken);
        saveStoredSession({
          sessionId: res.data.sessionId,
          sessionToken: res.data.sessionToken,
          language: res.data.language || language,
        });
      }
      if (res.data.mode) setSupportMode(res.data.mode);
      if (res.data.collectedLead) setCollectedLead(res.data.collectedLead);

      if (res.data.reply && res.data.reply.trim().length > 0) {
        const assistantMsg: ChatMessageItem = {
          id: `bot-${Date.now()}`,
          role: "assistant",
          text: res.data.reply,
          timestamp: formatChatTimestamp(new Date()),
          intent: res.data.intent,
          source: res.data.source,
          quickReplies: res.data.quickReplies,
          followUpSuggestions: res.data.followUpSuggestions,
          whatsappUrl: res.data.whatsappUrl,
          smsUrl: res.data.smsHref,
          suggestSiteVisit: res.data.suggestSiteVisit,
          suggestQuote: res.data.suggestQuote,
          suggestHandover: res.data.suggestHandover,
        };
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-err-${Date.now()}`,
          role: "assistant",
          text: `Reach us directly on WhatsApp (${contactSettings.phone}) for immediate assistance.`,
          timestamp: formatChatTimestamp(new Date()),
          whatsappUrl: buildWhatsAppChatUrl(
            contactSettings.whatsapp,
            trimmed,
            config.defaultWhatsappPrefix
          ),
          smsUrl: buildSmsHref(contactSettings.phone, trimmed),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleRequestHandover = async () => {
    if (!sessionId || !sessionToken) {
      await sendMessage("I would like to talk to a human specialist");
      return;
    }
    try {
      const res = await AxiosConfig.post<{
        mode: "ai" | "waiting_human" | "human" | "resolved";
        messages?: Array<{
          id: string;
          role: "user" | "assistant" | "admin" | "system";
          senderName?: string;
          text: string;
          timestamp: string;
        }>;
      }>(`/api/chatbot/session/${encodeURIComponent(sessionId)}/handover`, {
        sessionToken,
      });
      setSupportMode(res.data.mode || "waiting_human");
      if (Array.isArray(res.data.messages) && res.data.messages.length > 0) {
        setMessages(
          res.data.messages.map((m) => ({
            id: m.id,
            role: m.role,
            senderName: m.senderName,
            text: m.text,
            timestamp: formatChatTimestamp(new Date(m.timestamp)),
          }))
        );
      }
    } catch {
      await sendMessage("Talk to a specialist");
    }
  };

  const handleSubmitCsat = async (stars: number) => {
    if (!sessionId || !sessionToken || submittingRating) return;
    setSubmittingRating(true);
    try {
      await AxiosConfig.post(
        `/api/chatbot/session/${encodeURIComponent(sessionId)}/feedback`,
        { sessionToken, rating: stars }
      );
      setSubmittedRating(stars);
    } catch {
      // ignore quietly
    } finally {
      setSubmittingRating(false);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  const openRequestOverlay = () => {
    const seedText =
      inputValue.trim() ||
      latestUserMessage.trim() ||
      "Please share quotation & fabrication details";
    setRequestDraft(seedText);
    setShowRequestModal(true);
  };

  const handleConfirmSendRequest = () => {
    const text = requestDraft.trim();
    setShowRequestModal(false);
    setTab("chat");
    if (!text) return;
    setInputValue("");
    sendMessage(text);
  };

  const handleAssignSiteVisitFromRequest = () => {
    const text = requestDraft.trim();
    setShowRequestModal(false);
    if (text) {
      setQuickNote(text);
    }
    setTab("visit");
    clearCallTimer();
    setCallState("idle");
    triggerAvatarGesture("guide", 2600);
  };

  const handleCopyPhone = async () => {
    try {
      await navigator.clipboard.writeText(displayPhone);
      setPhoneCopied(true);
      window.setTimeout(() => setPhoneCopied(false), 2200);
    } catch {
      setPhoneCopied(false);
    }
  };

  const handleRequestCallback = async (e: FormEvent) => {
    e.preventDefault();
    setCbError("");
    const nameVal = cbName.trim();
    const phoneVal = cbPhone.trim();
    const emailVal = cbEmail.trim();
    if (nameVal.length < 2) {
      setCbError("Please enter your name.");
      return;
    }
    if (phoneVal.replace(/[^\d]/g, "").length < 7) {
      setCbError("Please enter a valid phone number.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      setCbError("Please enter a valid email address.");
      return;
    }
    setCbSubmitting(true);
    try {
      const res = await AxiosConfig.post<{ data?: { inquiryCode?: string } }>(
        "/api/contact-inquiries",
        {
          name: nameVal,
          email: emailVal,
          phone: phoneVal,
          department: "Direct Callback",
          intent: "Callback Request",
          subject: `Callback Request — ${displayAssistantName}`,
          message:
            cbNote.trim() || `Please call ${nameVal} back on ${phoneVal}.`,
          source: "chatbot_call",
        }
      );
      const refCode = res.data?.data?.inquiryCode || "CB-SENT";
      setCbDone(refCode);
      setCbNote("");
      clearCallTimer();
      setCallState("connected");
      triggerAvatarGesture("hi", 2800);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Could not submit callback request. Please try again.";
      setCbError(msg);
    } finally {
      setCbSubmitting(false);
    }
  };

  const handleQuickVisitBook = async (e: FormEvent) => {
    e.preventDefault();
    setQuickError("");
    if (!quickSubmitState.canBook) {
      setQuickError(quickSubmitState.disabledReason || "Select an open slot.");
      return;
    }
    if (
      !quickDate ||
      !quickSlot ||
      !quickName.trim() ||
      !quickEmail.trim() ||
      !quickPhone.trim()
    ) {
      setQuickError("Fill name, email, phone & slot.");
      return;
    }
    setQuickSubmitting(true);
    try {
      const res = await AxiosConfig.post<{
        data: SiteVisitBooking;
        slots?: SlotAvailabilityItem[];
        calendarDays?: MonthlyCalendarCell[];
      }>("/api/site-visits", {
        date: quickDate,
        slotTime: quickSlot,
        visitorName: quickName,
        visitorEmail: quickEmail,
        visitorPhone: quickPhone,
        locationName: "Nawala Showroom / Client Site",
        notes: quickNote.trim() || "Booked via Receptionist Desk",
      });
      const created = res.data.data;
      reserveSlotAndNotify(created, { showToast: true });
      clearWidgetSelection(CHATBOT_VISIT_WIDGET_ID);
      if (Array.isArray(res.data.slots)) {
        setQuickSlots(res.data.slots);
      }
      if (Array.isArray(res.data.calendarDays)) {
        setQuickCalendarDays(res.data.calendarDays);
      }
      setQuickBookingDone(
        `${created.id} · ${quickDate} (${created.slotLabel})`
      );
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Slot unavailable. Pick another.";
      setQuickError(msg);
    } finally {
      setQuickSubmitting(false);
    }
  };

  const handleHeaderTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    if (!touch) return;
    sheetTouchRef.current = { x: touch.clientX, y: touch.clientY, t: Date.now() };
  };

  const handleHeaderTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    const start = sheetTouchRef.current;
    sheetTouchRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;
    if (
      detectVerticalSwipeDown(
        start.x,
        start.y,
        touch.clientX,
        touch.clientY,
        Date.now() - start.t
      )
    ) {
      closeChatbot();
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={closeChatbot}
          className="sm:hidden fixed inset-0 z-[1240] bg-slate-950/35"
        />
      )}
      <div
        data-testid="floating-chatbot-root"
        className={`fixed right-3 sm:right-6 bottom-[82px] md:bottom-6 ${
          isOpen ? "z-[1250]" : "z-[70]"
        } flex flex-col items-end gap-3 pointer-events-none`}
      >
        <AnimatePresence>
          {isOpen && (
            <motion.section
              aria-label={displayAssistantName}
              data-testid="floating-chatbot-panel"
              onMouseEnter={() => setPanelHovered(true)}
              onMouseLeave={() => setPanelHovered(false)}
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="pointer-events-auto max-sm:fixed max-sm:inset-x-2 max-sm:bottom-[80px] max-sm:w-auto max-sm:h-[min(80dvh,590px)] max-sm:max-h-[calc(100dvh-130px)] relative sm:w-[min(440px,calc(100vw-2rem))] md:w-[min(700px,calc(100vw-2rem))] rounded-[24px] sm:rounded-[26px] bg-white border border-rose-200 shadow-[0_24px_60px_-16px_rgba(190,18,60,0.28),0_10px_28px_-10px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col md:flex-row sm:h-[min(620px,calc(100vh-7.5rem))] sm:max-h-[min(640px,calc(100vh-7.5rem))]"
            >
              {/* Desktop Left Column: Full Human-Interaction 3D Character Stage */}
              <div className="hidden md:flex w-[254px] shrink-0 border-r border-rose-100 bg-white">
                <ChatbotCharacterStage
                  assistantName={displayAssistantName}
                  mood={avatarMood}
                  callState={callState}
                  isTyping={sending}
                  isWaitingHuman={supportMode === "waiting_human"}
                  gestureNonce={gestureNonce}
                  variant="sidebar"
                  onSayHi={() => {
                    clearCallTimer();
                    setCallState("idle");
                    triggerAvatarGesture("hi", 2600);
                  }}
                  onShakeHands={() => startHandshakeInteraction(false)}
                  onCall={() => startCallInteraction(true)}
                  onRingCall={() => startCallInteraction(true)}
                  onSayBye={() => {
                    clearCallTimer();
                    setCallState("idle");
                    triggerAvatarGesture("bye", 2800);
                  }}
                />
              </div>

              {/* Right Column: Header, Mobile Character Bar, Active Tab & Composer */}
              <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
              {/* Mobile Bottom-Sheet Pull Handle + Perry Matilda Crimson Header */}
              <div
                onTouchStart={handleHeaderTouchStart}
                onTouchEnd={handleHeaderTouchEnd}
                className="bg-gradient-to-r from-[#b91525] via-[#d91b2c] to-[#e6192e] text-white border-b border-rose-300/40 shadow-[0_6px_22px_rgba(185,21,37,0.28)] shrink-0"
              >
                <div className="sm:hidden flex justify-center pt-2 pb-0.5">
                  <span className="w-10 h-1 rounded-full bg-white/60" />
                </div>
                <div className="px-4 py-2.5 sm:py-3.5 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => startHandshakeInteraction(true)}
                      aria-label={`Shake hands with ${displayAssistantName}`}
                      title="Click to shake hands"
                      className="md:hidden relative w-11 h-11 rounded-full shrink-0 bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                    >
                      <Chatbot3DReceptionistAvatar
                        variant="concierge"
                        isHovered={panelHovered}
                        isSpeaking={sending}
                        mood={avatarMood}
                        callState={callState}
                      />
                    </button>
                    <div className="min-w-0">
                      <div className="text-[15.5px] font-extrabold tracking-tight text-white truncate leading-tight">
                        {displayAssistantName}
                      </div>
                      <div className="text-[12px] font-medium text-rose-50 truncate mt-0.5">
                        {avatarMood === "call" && callState === "ringing"
                          ? "Ringing hotline..."
                          : avatarMood === "call" && callState === "connected"
                            ? displayPhone
                            : avatarMood === "handshake"
                              ? "Drag or tap hand to shake"
                              : sending
                                ? "Typing reply..."
                                : supportMode === "human"
                                  ? `${assignedAdminName || "Specialist"} Live`
                                  : supportMode === "waiting_human"
                                    ? "Waiting for specialist..."
                                    : contactSettings.email || "innovistametal@gmail.com"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {config.supportedLanguages && config.supportedLanguages.length > 1 && (
                      <div className="flex items-center rounded-lg border border-white/40 bg-white/15 p-0.5">
                        {config.supportedLanguages.map((langCode) => (
                          <button
                            key={langCode}
                            type="button"
                            onClick={() => handleSwitchLanguage(langCode)}
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold cursor-pointer border-0 transition-all ${
                              language === langCode
                                ? "bg-white text-[#c81426] shadow-xs"
                                : "bg-transparent text-white/95 hover:bg-white/20"
                            }`}
                          >
                            {LANGUAGE_LABELS[langCode]}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => startCallInteraction(true)}
                      aria-label={`Call ${displayAssistantName}`}
                      title={`Call ${displayPhone}`}
                      className={`w-9 h-9 rounded-full border shadow-xs flex items-center justify-center cursor-pointer transition-all ${
                        tab === "call"
                          ? "bg-white text-[#c81426] border-white"
                          : "bg-white/18 hover:bg-white/32 text-white border-white/40"
                      }`}
                    >
                      <FiPhoneCall className="text-sm" />
                    </button>
                    <a
                      href={globalWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Open WhatsApp chat"
                      title={config.whatsappTriggerLabel}
                      className="btn-anim-fx w-9 h-9 rounded-full bg-[#10B981] hover:bg-[#059669] text-white border border-white/50 shadow-xs flex items-center justify-center no-underline transition-all"
                    >
                      <FaWhatsapp className="text-sm" />
                    </a>
                    <button
                      type="button"
                      onClick={closeChatbot}
                      aria-label="Close chatbot"
                      className="w-9 h-9 rounded-full bg-white/18 hover:bg-white/32 text-white flex items-center justify-center cursor-pointer border border-white/40 transition-colors"
                    >
                      <FiX className="text-sm" />
                    </button>
                  </div>
                </div>

                {/* Live Human Handover Status Banner */}
                {(supportMode === "human" || supportMode === "waiting_human") && (
                  <div
                    className={`px-4 py-1.5 border-t text-[11px] font-semibold flex items-center justify-between gap-2 ${
                      supportMode === "human"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-amber-50 border-amber-200 text-amber-900"
                    }`}
                  >
                    <span className="truncate">
                      {supportMode === "human"
                        ? `${assignedAdminName || "Specialist"} connected — AI replies paused`
                        : "In live support queue — an Innovista specialist will join shortly"}
                    </span>
                    {supportMode === "human" && (
                      <button
                        type="button"
                        onClick={() => sendMessage("back to ai")}
                        className="px-2 py-0.5 rounded bg-white border border-emerald-300 text-emerald-700 text-[10px] font-bold cursor-pointer shrink-0"
                      >
                        Resume AI
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Compact Mobile/Tablet Gesture Strip (hidden on desktop where full stage sits on the left) */}
              {tab !== "call" && (
                <div className="md:hidden shrink-0 border-b border-rose-100 bg-rose-50/45 px-3 py-1.5">
                  <div className="flex items-center justify-between gap-1.5 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => {
                        clearCallTimer();
                        setCallState("idle");
                        triggerAvatarGesture("hi", 2600);
                        setMobileStageOpen(true);
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                        avatarMood === "hi"
                          ? "bg-[#fdecef] border-rose-300 text-[#c81e2b]"
                          : "bg-white border-rose-200/80 text-slate-700"
                      }`}
                    >
                      <FiSmile aria-hidden="true" className="text-xs text-[#e6192e]" />
                      <span>Hi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startHandshakeInteraction(true)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                        avatarMood === "handshake"
                          ? "bg-[#fdecef] border-rose-300 text-[#c81e2b]"
                          : "bg-white border-rose-200/80 text-slate-700"
                      }`}
                    >
                      <FaRegHandshake aria-hidden="true" className="text-xs text-[#e6192e]" />
                      <span>Shake Hands</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startCallInteraction(true)}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border bg-white border-rose-200/80 text-slate-700 cursor-pointer whitespace-nowrap"
                    >
                      <FiPhoneCall aria-hidden="true" className="text-xs text-[#e6192e]" />
                      <span>Call</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearCallTimer();
                        setCallState("idle");
                        triggerAvatarGesture("bye", 2600);
                        setMobileStageOpen(true);
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                        avatarMood === "bye"
                          ? "bg-[#fdecef] border-rose-300 text-[#c81e2b]"
                          : "bg-white border-rose-200/80 text-slate-700"
                      }`}
                    >
                      <MdWavingHand aria-hidden="true" className="text-xs text-[#e6192e]" />
                      <span>Bye</span>
                    </button>
                  </div>
                </div>
              )}

              {tab === "chat" ? (
                <>
                  {/* Messages Scroll Container */}
                  <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 bg-gradient-to-b from-[#fff7f8] via-white to-[#fff5f6]">
                    {mobileStageOpen && (
                      <div className="md:hidden">
                        <ChatbotCharacterStage
                          assistantName={displayAssistantName}
                          mood={avatarMood}
                          callState={callState}
                          isTyping={sending}
                          isWaitingHuman={supportMode === "waiting_human"}
                          gestureNonce={gestureNonce}
                          variant="inline"
                          onSayHi={() => {
                            clearCallTimer();
                            setCallState("idle");
                            triggerAvatarGesture("hi", 2600);
                          }}
                          onShakeHands={() => startHandshakeInteraction(true)}
                          onCall={() => startCallInteraction(true)}
                          onRingCall={() => startCallInteraction(true)}
                          onSayBye={() => {
                            clearCallTimer();
                            setCallState("idle");
                            triggerAvatarGesture("bye", 2600);
                          }}
                          onCloseInline={() => setMobileStageOpen(false)}
                        />
                      </div>
                    )}
                    {messages.map((msg, idx) => {
                      if (msg.role === "system") {
                        return (
                          <div key={msg.id} className="flex justify-center">
                            <span className="px-3 py-1 rounded-full bg-[#fdecef] border border-rose-200 text-[10.5px] font-semibold text-[#c81e2b] text-center">
                              {msg.text}
                            </span>
                          </div>
                        );
                      }
                      const isUser = msg.role === "user";
                      const isAdmin = msg.role === "admin";
                      const isLatestBot = idx === messages.length - 1 && !isUser;
                      const chipSuggestions =
                        msg.quickReplies && msg.quickReplies.length > 0
                          ? msg.quickReplies
                          : msg.followUpSuggestions && msg.followUpSuggestions.length > 0
                            ? msg.followUpSuggestions
                            : [];
                      const customUserBg =
                        isUser && hasCustomAccent
                          ? { backgroundColor: config.accentColor }
                          : undefined;

                      return (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18 }}
                          className={`flex flex-col ${
                            isUser ? "items-end" : "items-start"
                          }`}
                        >
                          {isAdmin && (
                            <span className="text-[10px] font-bold text-emerald-700 mb-0.5 px-1">
                              {msg.senderName || "Perry Matilda Specialist"} · Live
                            </span>
                          )}
                          <div
                            style={customUserBg}
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-snug whitespace-pre-line ${
                              isUser
                                ? "bg-gradient-to-br from-[#c81426] via-[#d91b2c] to-[#e6192e] text-white rounded-br-md shadow-[0_8px_20px_-8px_rgba(217,27,44,0.55)]"
                                : isAdmin
                                  ? "bg-gradient-to-br from-[#ECFDF5] to-[#D1FAE5] border border-[#34D399] text-[#064E3B] rounded-tl-md shadow-[0_4px_14px_rgba(16,185,129,0.14)]"
                                  : "bg-white border border-rose-200/80 text-slate-800 rounded-tl-md shadow-[0_4px_14px_-6px_rgba(15,23,42,0.08)]"
                            }`}
                          >
                            {msg.text}
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {msg.attachments.map((att) => (
                                  <a
                                    key={att.id}
                                    href={att.fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-semibold no-underline ${
                                      isUser
                                        ? "bg-white/20 text-white"
                                        : "bg-rose-50 border border-rose-200 text-[#c81e2b]"
                                    }`}
                                  >
                                    <FiPaperclip className="text-[10px]" />
                                    <span className="truncate max-w-[140px]">{att.fileName}</span>
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                          <span className="text-[11px] font-medium text-slate-400 mt-1 px-0.5 tabular-nums">
                            {msg.timestamp}
                          </span>

                          {/* Interactive Quick Replies & Follow-up Suggestions */}
                          {isLatestBot && chipSuggestions.length > 0 && msg.id !== "welcome-1" && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {chipSuggestions.map((chip) => (
                                <button
                                  key={chip}
                                  type="button"
                                  onClick={() => sendMessage(chip)}
                                  className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 hover:border-[#e6192e] hover:bg-[#e6192e] text-[11.5px] font-semibold text-[#c81e2b] hover:text-white shadow-xs cursor-pointer transition-all"
                                >
                                  {chip}
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Contextual Action Pills */}
                          {!isUser &&
                            !isAdmin &&
                            (msg.intent === "visit" ||
                              msg.suggestSiteVisit ||
                              msg.intent === "whatsapp" ||
                              msg.intent === "sms" ||
                              msg.intent === "quote" ||
                              msg.suggestQuote ||
                              msg.suggestHandover ||
                              config.autoSuggestWhatsapp) &&
                            msg.id !== "welcome-1" && (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {(msg.intent === "visit" || msg.suggestSiteVisit) && (
                                  <button
                                    type="button"
                                    onClick={() => setTab("visit")}
                                    className="px-2.5 py-1 rounded-lg bg-[#fdecef] hover:bg-rose-100 border border-rose-200 text-[#c81e2b] text-[11px] font-bold cursor-pointer transition-colors"
                                  >
                                    Pick Slot
                                  </button>
                                )}
                                {(msg.intent === "quote" || msg.suggestQuote) && (
                                  <Link
                                    to={
                                      isLoggedIn
                                        ? "/request-quote"
                                        : buildSignupRedirectUrl("/request-quote", "rfq")
                                    }
                                    onClick={() => setIsOpen(false)}
                                    className="btn-anim-fx px-2.5 py-1 rounded-lg bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#FB923C] text-[#C2410C] text-[11px] font-bold no-underline transition-colors"
                                  >
                                    Request Quote
                                  </Link>
                                )}
                                {config.handoverEnabled &&
                                  supportMode === "ai" &&
                                  (msg.suggestHandover || isLatestBot) && (
                                    <button
                                      type="button"
                                      onClick={handleRequestHandover}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF2FF] hover:bg-[#E0E7FF] border border-[#818CF8] text-[#3730A3] text-[11px] font-bold cursor-pointer transition-colors"
                                    >
                                      <FiHeadphones className="text-[11px]" />
                                      <span>Talk to Human</span>
                                    </button>
                                  )}
                                {msg.whatsappUrl && (
                                  <a
                                    href={msg.whatsappUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn-anim-fx inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#34D399] text-[#047857] text-[11px] font-bold no-underline transition-colors"
                                  >
                                    <FaWhatsapp className="text-xs" />
                                    <span>{config.whatsappTriggerLabel}</span>
                                  </a>
                                )}
                                {msg.smsUrl && (
                                  <a
                                    href={msg.smsUrl}
                                    className="btn-anim-fx inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F0F9FF] hover:bg-[#E0F2FE] border border-[#7DD3FC] text-[#0369A1] text-[11px] font-bold no-underline transition-colors"
                                  >
                                    <FiSmartphone className="text-[11px]" />
                                    <span>SMS</span>
                                  </a>
                                )}
                              </div>
                            )}
                        </motion.div>
                      );
                    })}

                    {/* Quick starter prompts shown cleanly when only welcome message is present */}
                    {messages.length <= 1 && !sending && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {config.quickPrompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => {
                              if (prompt.toLowerCase().includes("whatsapp")) {
                                window.open(
                                  globalWhatsappUrl,
                                  "_blank",
                                  "noopener,noreferrer"
                                );
                              } else {
                                sendMessage(prompt);
                              }
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 hover:border-[#e6192e] hover:bg-[#e6192e] text-[11.5px] font-semibold text-[#c81e2b] hover:text-white shadow-xs cursor-pointer transition-all"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Compact CSAT Feedback Bar */}
                    {config.enableFeedbackRating &&
                      sessionId &&
                      messages.filter((m) => m.role === "assistant" || m.role === "admin").length >= 2 && (
                        <div className="pt-1 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-1.5">
                          <span className="text-[10.5px] font-semibold text-[#c81e2b]">
                            {submittedRating
                              ? `Rated ${submittedRating}/5 — Thank you!`
                              : "Helpful so far?"}
                          </span>
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                disabled={submittingRating}
                                aria-label={`Rate ${star} stars`}
                                onClick={() => handleSubmitCsat(star)}
                                className="p-0.5 bg-transparent border-0 cursor-pointer text-amber-400 hover:scale-110 transition-transform"
                              >
                                <FiStar
                                  className={`text-xs ${
                                    submittedRating && star <= submittedRating
                                      ? "fill-amber-400 text-amber-500"
                                      : "text-rose-200"
                                  }`}
                                />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                    {sending && (
                      <div className="flex items-start">
                        <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-md bg-white border border-rose-200 shadow-xs flex items-center gap-1.5">
                          <motion.span
                            animate={{ opacity: [0.35, 1, 0.35] }}
                            transition={{ repeat: Infinity, duration: 0.9, delay: 0 }}
                            className="w-2 h-2 rounded-full bg-[#c81426]"
                          />
                          <motion.span
                            animate={{ opacity: [0.35, 1, 0.35] }}
                            transition={{ repeat: Infinity, duration: 0.9, delay: 0.2 }}
                            className="w-2 h-2 rounded-full bg-[#e6192e]"
                          />
                          <motion.span
                            animate={{ opacity: [0.35, 1, 0.35] }}
                            transition={{ repeat: Infinity, duration: 0.9, delay: 0.4 }}
                            className="w-2 h-2 rounded-full bg-rose-300"
                          />
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Clean Mode Switcher + Crimson Composer */}
                  <div className="px-4 pt-2.5 pb-3.5 border-t border-rose-100 bg-white space-y-2 shrink-0">
                    {collectedLead.requiredService && (
                      <div className="text-[10.5px] text-[#c81e2b] truncate">
                        Active inquiry: <strong className="text-[#9f1239]">{collectedLead.requiredService}</strong>
                        {collectedLead.projectLocation ? ` · ${collectedLead.projectLocation}` : ""}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <button
                        type="button"
                        onClick={() => {
                          setShowRequestModal(false);
                          clearCallTimer();
                          setCallState("idle");
                          setTab("chat");
                        }}
                        className={`px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap cursor-pointer transition-all ${
                          tab === "chat" && !showRequestModal
                            ? "bg-[#e6192e] border border-transparent text-white shadow-xs"
                            : "bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100"
                        }`}
                      >
                        Message
                      </button>
                      <button
                        type="button"
                        onClick={() => startCallInteraction(true)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap cursor-pointer bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100 transition-all"
                      >
                        <FiPhoneCall className="text-[11px]" />
                        <span>Call</span>
                      </button>
                      <button
                        type="button"
                        onClick={openRequestOverlay}
                        className={`px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap cursor-pointer transition-all ${
                          showRequestModal
                            ? "bg-[#e6192e] border border-transparent text-white shadow-xs"
                            : "bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100"
                        }`}
                      >
                        Request
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowRequestModal(false);
                          clearCallTimer();
                          setCallState("idle");
                          setTab("visit");
                          triggerAvatarGesture("guide", 2400);
                        }}
                        className="px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap cursor-pointer bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100 transition-all"
                      >
                        Site Visits ({openSlotCount > 0 ? openSlotCount : "Open"})
                      </button>
                    </div>

                    {pendingAttachments.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pendingAttachments.map((att) => (
                          <span
                            key={att.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-[#c81e2b] text-[10.5px] font-semibold"
                          >
                            <span className="truncate max-w-[150px]">{att.fileName}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${att.fileName}`}
                              onClick={() =>
                                setPendingAttachments((prev) => prev.filter((p) => p.id !== att.id))
                              }
                              className="bg-transparent border-0 p-0 text-rose-700 hover:text-red-600 cursor-pointer"
                            >
                              <FiX className="text-[11px]" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {uploadError && (
                      <div className="text-[10.5px] font-medium text-[#d91b2c]">{uploadError}</div>
                    )}

                    <form
                      onSubmit={handleChatSubmit}
                      className="flex items-center gap-1.5"
                    >
                      {config.enableFileUploads && (
                        <label
                          title="Upload drawing, BOQ, PDF or photo"
                          className={`w-10 h-11 sm:h-10 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-[#c81e2b] flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
                            uploadingFile ? "opacity-50 pointer-events-none" : ""
                          }`}
                        >
                          <FiPaperclip className="text-sm" />
                          <input
                            type="file"
                            className="sr-only"
                            accept=".pdf,.png,.jpg,.jpeg,.webp,.dwg,.dxf,.xlsx,.csv,.txt,.doc,.docx"
                            onChange={handleFileAttach}
                          />
                        </label>
                      )}
                      <label htmlFor="floating-chatbot-input" className="sr-only">
                        Ask a question
                      </label>
                      <input
                        id="floating-chatbot-input"
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        placeholder={
                          language === "si"
                            ? "ඔබගේ ප්‍රශ්නය මෙහි ලියන්න..."
                            : language === "ta"
                              ? "உங்கள் கேள்வியை இங்கே தட்டச்சு செய்யவும்..."
                              : "Ask about products, quotes, drawings..."
                        }
                        className="flex-1 min-w-0 h-11 sm:h-10 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-[#d91b2c] focus:ring-3 focus:ring-rose-500/10 focus:outline-none text-base sm:text-[13px] text-slate-900 placeholder:text-slate-400 transition-all"
                      />
                      <button
                        type="submit"
                        disabled={
                          sending ||
                          uploadingFile ||
                          (!inputValue.trim() && pendingAttachments.length === 0)
                        }
                        aria-label="Send message"
                        style={
                          hasCustomAccent
                            ? { backgroundColor: config.accentColor }
                            : undefined
                        }
                        className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-r from-[#c81426] to-[#e6192e] hover:from-[#b01222] hover:to-[#d41629] text-white shadow-[0_6px_16px_-6px_rgba(217,27,44,0.65)] flex items-center justify-center cursor-pointer border-0 disabled:opacity-45 disabled:shadow-none shrink-0 transition-all"
                      >
                        <FiSend className="text-sm" />
                      </button>
                    </form>
                  </div>
                </>
              ) : tab === "call" ? (
                /* Interactive Calling Desk & Callback Request Inside Chatbot */
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#fff7f8] via-white to-[#fff5f6]">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        clearCallTimer();
                        setCallState("idle");
                        setAvatarMood("idle");
                        setTab("chat");
                      }}
                      className="px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100 cursor-pointer transition-all"
                    >
                      Message
                    </button>
                    <button
                      type="button"
                      onClick={() => startCallInteraction(true)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap bg-[#e6192e] border border-transparent text-white shadow-xs cursor-pointer transition-all"
                    >
                      <FiPhoneCall className="text-[11px]" />
                      <span>Call</span>
                    </button>
                    <button
                      type="button"
                      onClick={openRequestOverlay}
                      className="px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100 cursor-pointer transition-all"
                    >
                      Request
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearCallTimer();
                        setCallState("idle");
                        setTab("visit");
                        triggerAvatarGesture("guide", 2400);
                      }}
                      className="px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100 cursor-pointer transition-all"
                    >
                      Site Visits ({openSlotCount})
                    </button>
                  </div>

                  {/* Mobile/Tablet Inline Calling Character Stage */}
                  <div className="md:hidden">
                    <ChatbotCharacterStage
                      assistantName={displayAssistantName}
                      mood={avatarMood}
                      callState={callState}
                      isTyping={false}
                      isWaitingHuman={false}
                      gestureNonce={gestureNonce}
                      variant="inline"
                      onSayHi={() => {
                        clearCallTimer();
                        setCallState("idle");
                        triggerAvatarGesture("hi", 2600);
                      }}
                      onShakeHands={() => startHandshakeInteraction(false)}
                      onCall={() => startCallInteraction(true)}
                      onRingCall={() => startCallInteraction(true)}
                      onSayBye={endCallInteraction}
                    />
                  </div>

                  {/* Direct Call Card */}
                  <div className="rounded-2xl border border-rose-200/90 bg-white p-4 shadow-[0_10px_28px_-14px_rgba(217,27,44,0.2)] space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                          {callState === "ringing" && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 rounded-full bg-rose-400/35 animate-ping"
                            />
                          )}
                          <span
                            className={`relative flex h-11 w-11 items-center justify-center rounded-full text-white shadow-xs transition-colors ${
                              callState === "connected"
                                ? "bg-emerald-600"
                                : "bg-gradient-to-br from-[#c81426] to-[#e6192e]"
                            }`}
                          >
                            <FiPhoneCall className="text-lg" />
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#c81e2b]">
                            {callState === "ringing"
                              ? "Ringing Desk..."
                              : "Direct Phone Line"}
                          </div>
                          <div className="text-[16px] font-extrabold text-slate-900 tabular-nums truncate">
                            {displayPhone}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {displayHours}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={endCallInteraction}
                        aria-label="End call view and wave goodbye"
                        title="End call and return to chat"
                        className="w-9 h-9 rounded-full border border-rose-200 bg-rose-50 hover:bg-[#e6192e] text-[#c81e2b] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                      >
                        <FiPhoneOff className="text-sm" />
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={telHref}
                        onClick={() => startCallInteraction(true)}
                        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#c81426] to-[#e6192e] hover:from-[#b01222] hover:to-[#d41629] px-3.5 py-2.5 text-xs font-bold text-white shadow-[0_8px_20px_-8px_rgba(217,27,44,0.65)] no-underline transition-all"
                      >
                        <FiPhone className="text-sm" />
                        <span>Call Now</span>
                      </a>
                      <a
                        href={buildWhatsAppChatUrl(
                          contactSettings.whatsapp,
                          "Hi, I would like to speak with your team.",
                          config.defaultWhatsappPrefix
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white no-underline transition-colors shrink-0"
                      >
                        <FaWhatsapp className="text-sm" />
                        <span>WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyPhone()}
                        aria-label="Copy phone number"
                        title="Copy phone number"
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 px-2.5 py-2.5 text-xs font-semibold text-slate-700 cursor-pointer transition-colors shrink-0"
                      >
                        {phoneCopied ? (
                          <FiCheck className="text-sm text-emerald-600" />
                        ) : (
                          <FiCopy className="text-sm" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Request a Callback Form (persisted to /api/contact-inquiries) */}
                  <div className="rounded-2xl border border-rose-200/80 bg-white p-3.5 space-y-2.5">
                    <div>
                      <h3 className="text-[13px] font-bold text-slate-900 m-0">
                        Request a Callback
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
                        Leave your details and our team will call you back.
                      </p>
                    </div>

                    {cbDone ? (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-center space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                          <FiCheck className="text-sm" />
                          <span>Callback Requested · {cbDone}</span>
                        </div>
                        <p className="text-[11px] text-emerald-700 m-0">
                          We&apos;ll reach out shortly on {cbPhone}.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setCbDone(null);
                            setCbError("");
                          }}
                          className="mt-1 px-3 py-1 rounded-lg border border-emerald-300 bg-white text-[11px] font-semibold text-emerald-700 cursor-pointer"
                        >
                          Request Another
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleRequestCallback} className="space-y-2">
                        <input
                          type="text"
                          placeholder="Your Name"
                          aria-label="Your name for callback"
                          value={cbName}
                          onChange={(e) => setCbName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#d91b2c] focus:outline-none text-xs text-slate-900"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="tel"
                            placeholder="Phone (+94...)"
                            aria-label="Phone number for callback"
                            value={cbPhone}
                            onChange={(e) => setCbPhone(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#d91b2c] focus:outline-none text-xs text-slate-900"
                          />
                          <input
                            type="email"
                            placeholder="Email Address"
                            aria-label="Email address for callback"
                            value={cbEmail}
                            onChange={(e) => setCbEmail(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#d91b2c] focus:outline-none text-xs text-slate-900"
                          />
                        </div>
                        <input
                          type="text"
                          placeholder="Best time or topic (optional)"
                          aria-label="Best time to call or topic"
                          value={cbNote}
                          onChange={(e) => setCbNote(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-[#d91b2c] focus:outline-none text-xs text-slate-900"
                        />
                        {cbError && (
                          <div className="text-[11px] font-medium text-[#d91b2c]">{cbError}</div>
                        )}
                        <button
                          type="submit"
                          disabled={cbSubmitting}
                          className="w-full py-2 rounded-xl bg-[#fdecef] hover:bg-rose-100 border border-rose-200 text-[#c81e2b] text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors"
                        >
                          {cbSubmitting ? "Sending Request..." : "Call Me Back"}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              ) : (
                /* Quick Site Visit Slot Booking Inside Chatbot */
                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#fff7f8] via-white to-[#fff5f6]">
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      <button
                        type="button"
                        onClick={() => {
                          clearCallTimer();
                          setCallState("idle");
                          setTab("chat");
                        }}
                        className="px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100 cursor-pointer transition-all"
                      >
                        Message
                      </button>
                      <button
                        type="button"
                        onClick={() => startCallInteraction(true)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100 cursor-pointer transition-all"
                      >
                        <FiPhoneCall className="text-[11px]" />
                        <span>Call</span>
                      </button>
                      <button
                        type="button"
                        onClick={openRequestOverlay}
                        className="px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap bg-[#fdecef] border border-rose-200 text-[#c81e2b] hover:bg-rose-100 cursor-pointer transition-all"
                      >
                        Request
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab("visit")}
                        className="px-3 py-1 rounded-lg text-[12px] font-bold whitespace-nowrap bg-[#e6192e] border border-transparent text-white shadow-xs cursor-pointer transition-all"
                      >
                        Site Visits ({openSlotCount})
                      </button>
                    </div>
                  </div>

                  {quickBookingDone ? (
                    <div className="rounded-xl border border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50 p-3.5 text-center space-y-2 shadow-[0_4px_16px_rgba(16,185,129,0.14)]">
                      <div className="text-xs font-bold text-emerald-800">
                        Confirmed · {quickBookingDone}
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <a
                          href={buildWhatsAppChatUrl(
                            contactSettings.whatsapp,
                            `Booked site visit ${quickBookingDone} (${quickName})`,
                            "Hi Innovista:"
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-anim-fx inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold no-underline shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                        >
                          <FaWhatsapp /> <span>Share on WhatsApp</span>
                        </a>
                        <Link
                          to="/contact"
                          onClick={closeChatbot}
                          className="btn-anim-fx py-2 px-3 rounded-xl border border-rose-200 bg-white text-xs font-bold text-[#c81e2b] no-underline"
                        >
                          Sync with Google Calendar
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickBookingDone(null);
                            setQuickError("");
                          }}
                          className="py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 text-xs font-semibold text-slate-700 cursor-pointer"
                        >
                          Book Another Slot
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleQuickVisitBook} className="space-y-2.5">
                      {/* Compact Month & Date Picker */}
                      <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleQuickShiftMonth(-1)}
                              disabled={quickMonth <= currentMonthKey}
                              aria-label="Previous month"
                              className="w-6 h-6 rounded-md border border-rose-200 bg-white text-[#c81e2b] flex items-center justify-center cursor-pointer disabled:opacity-40"
                            >
                              <FiChevronLeft className="text-xs" />
                            </button>
                            <span className="text-[11px] font-bold text-[#0F172A] tabular-nums px-1">
                              {formatMonthHeading(quickMonth)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuickShiftMonth(1)}
                              aria-label="Next month"
                              className="w-6 h-6 rounded-md border border-rose-200 bg-white text-[#c81e2b] flex items-center justify-center cursor-pointer"
                            >
                              <FiChevronRight className="text-xs" />
                            </button>
                          </div>
                          <input
                            type="date"
                            aria-label="Choose visit date"
                            min={todayIso}
                            value={quickDate}
                            onChange={(e) => {
                              if (e.target.value) handleQuickSelectDate(e.target.value);
                            }}
                            className="px-1.5 py-0.5 rounded-md border border-rose-200 bg-white text-[10px] font-bold text-[#0F172A] tabular-nums"
                          />
                        </div>

                        <div className="grid grid-cols-7 gap-0.5 text-center">
                          {["S", "M", "T", "W", "T", "F", "S"].map((w, idx) => (
                            <div key={`${w}-${idx}`} className="text-[9px] font-bold text-[#c81e2b]">
                              {w}
                            </div>
                          ))}
                          {mergedQuickCalendarDays.map((cell, idx) => {
                            if (!cell.isCurrentMonth || !cell.isoDate) {
                              return <div key={`qpad-${idx}`} className="h-7" />;
                            }
                            const active = cell.isoDate === quickDate;
                            const disabled = cell.isPast || !cell.available;
                            return (
                              <button
                                key={cell.isoDate}
                                type="button"
                                disabled={disabled}
                                onClick={() => handleQuickSelectDate(cell.isoDate)}
                                title={`${cell.isoDate}: ${cell.openSlotCount} open`}
                                className={`h-7 rounded-md border text-[10px] font-bold tabular-nums flex items-center justify-center transition-all ${
                                  active
                                    ? "bg-[#e6192e] border-[#e6192e] text-white shadow-xs cursor-pointer"
                                    : disabled
                                      ? "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed"
                                      : "bg-white border-rose-200 text-slate-800 hover:border-[#e6192e] cursor-pointer"
                                }`}
                              >
                                {cell.dayNum}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        {mergedQuickSlots.map((slot) => (
                          <button
                            key={slot.id || slot.time}
                            type="button"
                            disabled={slot.disabled}
                            data-testid={`chatbot-slot-${slot.time}`}
                            data-slot-status={slot.statusLabel}
                            onClick={() => handleQuickSelectSlot(slot.time)}
                            aria-pressed={slot.isSelectedByCurrent}
                            className={`py-1.5 px-2 rounded-lg border text-xs font-semibold tabular-nums text-left transition-all ${
                              slot.disabled
                                ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-75"
                                : slot.isSelectedByCurrent
                                  ? "bg-[#e6192e] border-[#e6192e] text-white shadow-xs cursor-pointer"
                                  : "bg-white border-rose-200 hover:border-[#e6192e] text-slate-800 cursor-pointer"
                            }`}
                          >
                            <div className="truncate">{slot.label}</div>
                            <div
                              className={`text-[10px] font-normal truncate ${
                                slot.disabled
                                  ? "text-slate-400"
                                  : slot.isSelectedByCurrent
                                    ? "text-rose-100"
                                    : "text-emerald-600 font-semibold"
                              }`}
                            >
                              {slot.statusLabel}
                            </div>
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        placeholder="Full Name"
                        value={quickName}
                        onChange={(e) => setQuickName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-[#d91b2c] focus:outline-none focus:ring-2 focus:ring-rose-500/10 text-xs text-slate-900"
                      />
                      <input
                        type="email"
                        placeholder="Email Address"
                        value={quickEmail}
                        onChange={(e) => setQuickEmail(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-[#d91b2c] focus:outline-none focus:ring-2 focus:ring-rose-500/10 text-xs text-slate-900"
                      />
                      <input
                        type="tel"
                        placeholder="Phone (+94...)"
                        value={quickPhone}
                        onChange={(e) => setQuickPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:border-[#d91b2c] focus:outline-none focus:ring-2 focus:ring-rose-500/10 text-xs text-slate-900"
                      />
                      {quickNote && (
                        <input
                          type="text"
                          placeholder="Visit note"
                          value={quickNote}
                          onChange={(e) => setQuickNote(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-rose-50/40 focus:border-[#d91b2c] focus:outline-none text-xs text-slate-900"
                        />
                      )}

                      {quickError && (
                        <div className="text-[11px] font-medium text-[#d91b2c]">
                          {quickError}
                        </div>
                      )}

                      <button
                        type="submit"
                        data-testid="chatbot-visit-submit"
                        disabled={!quickSubmitState.canBook}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#c81426] to-[#e6192e] hover:from-[#b01222] hover:to-[#d41629] text-white text-xs font-bold shadow-[0_8px_20px_-8px_rgba(217,27,44,0.65)] cursor-pointer border-0 disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed transition-all"
                      >
                        {quickSubmitting
                          ? "Booking..."
                          : quickSubmitState.allSlotsReserved
                            ? "All Slots Reserved"
                            : !quickSubmitState.canBook && quickSubmitState.disabledReason
                              ? quickSubmitState.disabledReason
                              : "Book Slot Now"}
                      </button>

                      <Link
                        to="/contact"
                        onClick={closeChatbot}
                        className="block text-center text-[11px] font-bold text-[#c81e2b] no-underline pt-1"
                      >
                        Open Full Contact Page →
                      </Link>
                    </form>
                  )}
                </div>
              )}

              {/* In-Card Centered "Send request" Confirmation Modal */}
              <AnimatePresence>
                {showRequestModal && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="absolute inset-0 z-30 bg-slate-950/40 flex items-center justify-center p-4"
                  >
                    <motion.div
                      role="dialog"
                      aria-modal="true"
                      aria-labelledby="chatbot-send-request-title"
                      data-testid="chatbot-request-modal"
                      initial={{ opacity: 0, scale: 0.94, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.94, y: 8 }}
                      transition={{ duration: 0.18 }}
                      className="w-full max-w-[316px] rounded-[20px] bg-white p-4 shadow-[0_20px_48px_rgba(15,23,42,0.24)] border border-rose-200 space-y-3"
                    >
                      <div className="space-y-1">
                        <h3
                          id="chatbot-send-request-title"
                          className="text-[16px] font-bold text-slate-900 leading-tight m-0"
                        >
                          Send request
                        </h3>
                        <p className="text-[12px] text-slate-600 leading-snug m-0">
                          Send this as a request to{" "}
                          <strong className="font-semibold text-[#c81e2b]">
                            {displayAssistantName}
                          </strong>
                          , or turn it into a scheduled site visit.
                        </p>
                      </div>

                      <input
                        type="text"
                        aria-label="Request message"
                        value={requestDraft}
                        onChange={(e) => setRequestDraft(e.target.value)}
                        className="w-full rounded-xl bg-rose-50/40 border border-rose-200 px-3 py-2.5 text-[12.5px] text-slate-900 focus:bg-white focus:border-[#d91b2c] focus:outline-none"
                      />

                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => setShowRequestModal(false)}
                          className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11.5px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleConfirmSendRequest}
                          className="flex-1 min-w-0 px-2 py-2 rounded-xl bg-[#fdecef] hover:bg-rose-100 text-[#c81e2b] text-[11.5px] font-bold cursor-pointer border-0 whitespace-nowrap"
                        >
                          Send as request
                        </button>
                        <button
                          type="button"
                          onClick={handleAssignSiteVisitFromRequest}
                          className="flex-1 min-w-0 px-2 py-2 rounded-xl bg-gradient-to-r from-[#c81426] to-[#e6192e] text-white text-[11.5px] font-bold shadow-xs cursor-pointer border-0 whitespace-nowrap"
                        >
                          Book Visit
                        </button>
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Pinned Floating Perry Matilda Portrait Launcher with Hi / Goodbye Bubble & Quick Shake/Call Actions */}
        <div
          className="pointer-events-auto flex items-end gap-2.5"
          onMouseEnter={() => {
            if (!isOpen) setLauncherHovered(true);
          }}
          onMouseLeave={() => {
            setLauncherHovered(false);
            setLauncherPreviewMood("idle");
          }}
        >
          <AnimatePresence>
            {!isOpen && (farewellVisible || launcherHovered) && (
              <motion.div
                key={farewellVisible ? "bye-bubble" : "hi-bubble"}
                initial={{ opacity: 0, x: 10, scale: 0.94 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 8, scale: 0.94 }}
                transition={{ duration: 0.2 }}
                className="relative hidden sm:flex flex-col gap-1.5 mb-3 rounded-2xl border border-rose-200 bg-white px-3.5 py-2.5 shadow-[0_14px_32px_-10px_rgba(217,27,44,0.28)]"
              >
                <button
                  type="button"
                  onClick={openChatbot}
                  className="inline-flex items-center gap-1.5 bg-transparent border-0 p-0 text-xs font-semibold text-slate-800 hover:text-[#c81e2b] cursor-pointer whitespace-nowrap text-left"
                >
                  <MdWavingHand aria-hidden="true" className="text-sm text-[#e6192e] shrink-0" />
                  <span>
                    {farewellVisible
                      ? "Goodbye! Here anytime you need me."
                      : `Hi! I'm ${displayAssistantName} — let's chat.`}
                  </span>
                </button>

                {!farewellVisible && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onMouseEnter={() => setLauncherPreviewMood("handshake")}
                      onMouseLeave={() => setLauncherPreviewMood("idle")}
                      onClick={openChatbotWithHandshake}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50/70 hover:bg-[#e6192e] hover:border-[#e6192e] px-2.5 py-0.5 text-[11px] font-semibold text-[#c81e2b] hover:text-white cursor-pointer transition-colors"
                    >
                      <FaRegHandshake aria-hidden="true" className="text-xs" />
                      <span>Shake</span>
                    </button>
                    <button
                      type="button"
                      onMouseEnter={() => setLauncherPreviewMood("call")}
                      onMouseLeave={() => setLauncherPreviewMood("idle")}
                      onClick={openChatbotWithCall}
                      className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50/70 hover:bg-[#e6192e] hover:border-[#e6192e] px-2.5 py-0.5 text-[11px] font-semibold text-[#c81e2b] hover:text-white cursor-pointer transition-colors"
                    >
                      <FiPhoneCall aria-hidden="true" className="text-[10.5px]" />
                      <span>Call</span>
                    </button>
                  </div>
                )}

                <span
                  aria-hidden="true"
                  className="absolute -right-1.5 bottom-4 h-2.5 w-2.5 rotate-45 border-t border-r border-rose-200 bg-white"
                />
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            data-testid="floating-chatbot-ball"
            aria-label={
              isOpen
                ? `Close ${displayAssistantName} chat`
                : `Open ${displayAssistantName} assistant`
            }
            aria-expanded={isOpen}
            onClick={() => (isOpen ? closeChatbot() : openChatbot())}
            whileHover={isOpen ? { scale: 1.07 } : { scale: 1.05, y: -3 }}
            whileTap={{ scale: 0.94 }}
            className={`relative items-center justify-center cursor-pointer transition-all ${
              isOpen
                ? "hidden sm:flex w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-[#c81426] to-[#e6192e] text-white border-2 border-white shadow-[0_12px_28px_-6px_rgba(217,27,44,0.55)]"
                : "flex w-[74px] h-[94px] sm:w-[92px] sm:h-[116px] rounded-[28px] bg-transparent border-0 p-0 overflow-visible"
            }`}
          >
            {isOpen ? (
              <FiX className="text-xl relative z-10" />
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute -inset-2.5 rounded-[34px] blur-lg transition-all duration-300 bg-[radial-gradient(circle,rgba(230,25,46,0.42)_0%,rgba(244,63,94,0.22)_54%,transparent_76%)] ${
                    launcherHovered ? "opacity-100 scale-110" : "opacity-80 scale-100"
                  }`}
                />
                <Chatbot3DReceptionistAvatar
                  variant="launcher"
                  frame="portrait"
                  isHovered={launcherHovered}
                  mood={
                    farewellVisible
                      ? "bye"
                      : launcherPreviewMood !== "idle"
                        ? launcherPreviewMood
                        : avatarMood
                  }
                  callState={launcherPreviewMood === "call" ? "ringing" : callState}
                />
              </>
            )}
          </motion.button>
        </div>
      </div>
    </MotionConfig>
  );
}
