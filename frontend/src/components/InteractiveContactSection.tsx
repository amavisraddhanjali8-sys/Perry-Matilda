import { useEffect, useRef, useState, type FormEvent } from "react";
import { MotionConfig } from "framer-motion";
import { FiArrowRight, FiCheckCircle, FiMail, FiPhone } from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { useSiteSettings } from "../Context/SiteSettingsContext";
import { auth } from "../lib/firebase";
import { saveInquiryToFirestore } from "../lib/firestoreService";
import {
  DEFAULT_SITE_CONTACT_SETTINGS,
  formatTelHref,
} from "../../../shared/footerConsultationHelpers";
import {
  PERRY_GUIDE_STEPS,
  getNextIncompleteContactField,
  validateSimpleContactForm,
  type CharacterPoseId,
  type PerryContactField,
  type PerryGuideField,
  type PerryMood,
} from "../utils/contactShowcaseHelpers";
import Contact3DCharacterStage from "./Contact3DCharacterStage";

export interface InteractiveContactSectionProps {
  variant?: "footer" | "page" | "home";
  idPrefix?: string;
}

export default function InteractiveContactSection({
  variant = "footer",
  idPrefix = "get-in-touch",
}: InteractiveContactSectionProps) {
  const { user } = useAuth();
  const { contactSettings } = useSiteSettings();

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const messageInputRef = useRef<HTMLTextAreaElement | null>(null);
  const hasInteractedRef = useRef(false);

  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [message, setMessage] = useState("");

  const [pose, setPose] = useState<CharacterPoseId>("handshake");
  const [mood, setMood] = useState<PerryMood>("hi");
  const [activeField, setActiveField] = useState<PerryContactField>("none");
  const [guideStepIndex, setGuideStepIndex] = useState(0);
  const [errorHint, setErrorHint] = useState("");

  const [touched, setTouched] = useState<Partial<Record<PerryGuideField, boolean>>>({});
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useEffect(() => {
    if (user?.name && !name) {
      setName(user.name);
    }
    if (user?.email && !email) {
      setEmail(user.email);
    }
  }, [user?.name, user?.email, name, email]);

  const errors = validateSimpleContactForm({ name, email, message });
  const isFormValid = Object.keys(errors).length === 0;
  const completedSteps: Record<PerryGuideField, boolean> = {
    name: !errors.name,
    email: !errors.email,
    message: !errors.message,
  };

  const visibleError = (field: PerryGuideField): string | undefined => {
    if (!touched[field] && !attemptedSubmit) return undefined;
    return errors[field];
  };

  const focusField = (field: PerryGuideField) => {
    hasInteractedRef.current = true;
    setActiveField(field);
    const stepIdx = PERRY_GUIDE_STEPS.findIndex((step) => step.id === field);
    if (stepIdx >= 0) setGuideStepIndex(stepIdx);
    setMood("guide");
    if (field === "name") nameInputRef.current?.focus();
    if (field === "email") emailInputRef.current?.focus();
    if (field === "message") messageInputRef.current?.focus();
  };

  const handleFieldFocus = (field: PerryGuideField) => {
    hasInteractedRef.current = true;
    setActiveField(field);
    setErrorHint("");
    const stepIdx = PERRY_GUIDE_STEPS.findIndex((step) => step.id === field);
    if (stepIdx >= 0) setGuideStepIndex(stepIdx);
    setMood(isFormValid ? "ready" : "typing");
  };

  const handleFieldBlur = (field: PerryGuideField) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setActiveField((prev) => (prev === field ? "none" : prev));
    if (isFormValid) {
      setMood("ready");
    }
  };

  const handleSayHi = () => {
    hasInteractedRef.current = true;
    setActiveField("none");
    setErrorHint("");
    setMood("hi");
  };

  const handleShakeHands = () => {
    hasInteractedRef.current = true;
    setActiveField("none");
    setErrorHint("");
    setPose("handshake");
    setMood("handshake");
  };

  const handleGuideNext = () => {
    hasInteractedRef.current = true;
    if (submittedRef) {
      setSubmittedRef(null);
      setErrorHint("");
      setGuideStepIndex(0);
      setMood("guide");
      return;
    }

    const nextMissing = getNextIncompleteContactField({ name, email, message });
    if (nextMissing) {
      const currentIdx = PERRY_GUIDE_STEPS.findIndex((step) => step.id === activeField);
      if (mood === "guide" || mood === "typing") {
        const cycledIdx = (Math.max(currentIdx, guideStepIndex) + 1) % PERRY_GUIDE_STEPS.length;
        focusField(PERRY_GUIDE_STEPS[cycledIdx].id);
      } else {
        focusField(nextMissing);
      }
      return;
    }

    setActiveField("none");
    setMood("ready");
  };

  const handleSayBye = () => {
    hasInteractedRef.current = true;
    setActiveField("none");
    setErrorHint("");
    setMood("bye");
  };

  const handleSectionMouseEnter = () => {
    if (mood === "bye" && !submittedRef) {
      setMood(isFormValid ? "ready" : "hi");
    }
  };

  const handleSectionMouseLeave = () => {
    if (
      hasInteractedRef.current &&
      activeField === "none" &&
      !submitting &&
      !submittedRef &&
      mood !== "bye"
    ) {
      setMood("bye");
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    hasInteractedRef.current = true;
    setAttemptedSubmit(true);

    if (!isFormValid) {
      const firstInvalid = getNextIncompleteContactField({ name, email, message });
      if (firstInvalid) {
        setErrorHint(errors[firstInvalid] || "Please check the highlighted field.");
        setActiveField(firstInvalid);
        const idx = PERRY_GUIDE_STEPS.findIndex((step) => step.id === firstInvalid);
        if (idx >= 0) setGuideStepIndex(idx);
        setMood("error");
        if (firstInvalid === "name") nameInputRef.current?.focus();
        if (firstInvalid === "email") emailInputRef.current?.focus();
        if (firstInvalid === "message") messageInputRef.current?.focus();
      }
      return;
    }

    try {
      setSubmitting(true);
      setSubmitError("");
      setErrorHint("");
      const res = await AxiosConfig.post<{
        data?: { inquiryCode?: string };
      }>("/api/contact-inquiries", {
        name: name.trim(),
        email: email.trim(),
        phone: "",
        department: "General Consultation",
        intent: "Contact Message",
        subject: "Website Inquiry — Perry Matilda",
        message: message.trim(),
        source: variant === "page" ? "contact_page" : variant === "home" ? "home_page" : "footer",
      });
      const refCode = res.data?.data?.inquiryCode || "CON-SENT";
      if (auth.currentUser?.emailVerified) {
        void saveInquiryToFirestore(auth.currentUser, {
          inquiryCode: refCode === "CON-SENT" ? `CON_${Date.now()}` : refCode,
          name: name.trim(),
          phone: "",
          subject: "Website Inquiry — Perry Matilda",
          message: message.trim(),
          department: "GENERAL",
        }).catch(() => {});
      }
      setSubmittedRef(refCode);
      setMessage("");
      setTouched({});
      setAttemptedSubmit(false);
      setActiveField("none");
      setMood("sent");
    } catch {
      const msg = "Could not send your message. Please try again.";
      setSubmitError(msg);
      setErrorHint(msg);
      setMood("error");
    } finally {
      setSubmitting(false);
    }
  };

  const displayEmail = contactSettings.email || DEFAULT_SITE_CONTACT_SETTINGS.email;
  const displayPhone = contactSettings.phone || DEFAULT_SITE_CONTACT_SETTINGS.phone;

  const nameError = visibleError("name");
  const emailError = visibleError("email");
  const messageError = visibleError("message");

  const inputBaseClass =
    "w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border text-sm text-slate-900 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-rose-500/10 transition-colors";

  const HeadingTag = variant === "page" ? "h1" : "h2";

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-testid={`interactive-contact-${variant}`}
        onMouseEnter={handleSectionMouseEnter}
        onMouseLeave={handleSectionMouseLeave}
        className={`w-full bg-white ${
          variant === "page" || variant === "home"
            ? "py-10 sm:py-16 lg:py-20"
            : "py-10 sm:py-14"
        }`}
      >
        <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Column: Exact Perry Matilda 3D Character with Soft Rose Glow & Interactions */}
            <div className="lg:col-span-5 xl:col-span-6 flex items-center justify-center">
              <Contact3DCharacterStage
                pose={pose}
                onChangePose={setPose}
                mood={mood}
                activeField={activeField}
                guideStepIndex={guideStepIndex}
                visitorName={name}
                errorHint={errorHint}
                completedSteps={completedSteps}
                onSayHi={handleSayHi}
                onShakeHands={handleShakeHands}
                onGuideNext={handleGuideNext}
                onSayBye={handleSayBye}
                onFocusStep={focusField}
                compact={variant === "footer"}
              />
            </div>

            {/* Right Column: Get in Touch Pill, Heading, Elevated Form Card & Direct Contact Chips */}
            <div className="lg:col-span-7 xl:col-span-6 w-full max-w-[540px] mx-auto lg:mx-0">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#fdecef] px-3.5 py-1.5 text-xs font-semibold text-[#c81e2b]">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-[#e6192e]"
                />
                <span>Get in Touch</span>
              </div>

              <HeadingTag className="mt-4 mb-6 text-3xl sm:text-[42px] font-extrabold tracking-[-0.025em] leading-[1.12] text-[#111827] font-['Plus_Jakarta_Sans',sans-serif]">
                Hi, I&apos;m{" "}
                <span className="text-[#d91b2c]">Perry Matilda</span>
              </HeadingTag>

              {/* Crisp Elevated White Form Card */}
              <div className="rounded-2xl bg-white border border-slate-200/85 p-6 sm:p-8 shadow-[0_22px_54px_-24px_rgba(15,23,42,0.18),0_4px_14px_-6px_rgba(15,23,42,0.06)]">
                {submittedRef ? (
                  <div className="py-10 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 text-[#d91b2c] flex items-center justify-center mx-auto">
                      <FiCheckCircle className="text-2xl" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 m-0">
                      Message Sent
                    </h3>
                    <p className="text-sm text-slate-600 m-0 max-w-sm mx-auto leading-relaxed">
                      Thank you for reaching out. Your reference number is{" "}
                      <span className="font-bold text-[#d91b2c] tabular-nums">
                        {submittedRef}
                      </span>
                      .
                    </p>
                    <div className="pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setSubmittedRef(null);
                          setMood("hi");
                          setActiveField("none");
                        }}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#e6192e] hover:bg-[#c81426] text-white text-xs font-semibold border-0 cursor-pointer shadow-sm transition-colors"
                      >
                        <span>Send Another Message</span>
                        <FiArrowRight className="text-xs" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    <div>
                      <label
                        htmlFor={`${idPrefix}-name`}
                        className="block text-[13px] font-bold text-[#111827] mb-1.5"
                      >
                        Name
                      </label>
                      <input
                        ref={nameInputRef}
                        id={`${idPrefix}-name`}
                        name="name"
                        type="text"
                        required
                        autoComplete="name"
                        aria-invalid={Boolean(nameError)}
                        value={name}
                        placeholder="Your name"
                        onFocus={() => handleFieldFocus("name")}
                        onBlur={() => handleFieldBlur("name")}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (!touched.name) {
                            setTouched((prev) => ({ ...prev, name: true }));
                          }
                          if (mood !== "typing") setMood("typing");
                        }}
                        className={`${inputBaseClass} ${
                          nameError
                            ? "border-[#e6192e]"
                            : "border-slate-200 focus:border-[#d91b2c]"
                        }`}
                      />
                      {nameError && (
                        <p
                          role="alert"
                          className="text-[11px] font-medium text-[#d91b2c] mt-1 mb-0"
                        >
                          {nameError}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`${idPrefix}-email`}
                        className="block text-[13px] font-bold text-[#111827] mb-1.5"
                      >
                        Email
                      </label>
                      <input
                        ref={emailInputRef}
                        id={`${idPrefix}-email`}
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        aria-invalid={Boolean(emailError)}
                        value={email}
                        placeholder="Your email address"
                        onFocus={() => handleFieldFocus("email")}
                        onBlur={() => handleFieldBlur("email")}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (!touched.email) {
                            setTouched((prev) => ({ ...prev, email: true }));
                          }
                          if (mood !== "typing") setMood("typing");
                        }}
                        className={`${inputBaseClass} ${
                          emailError
                            ? "border-[#e6192e]"
                            : "border-slate-200 focus:border-[#d91b2c]"
                        }`}
                      />
                      {emailError && (
                        <p
                          role="alert"
                          className="text-[11px] font-medium text-[#d91b2c] mt-1 mb-0"
                        >
                          {emailError}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor={`${idPrefix}-message`}
                        className="block text-[13px] font-bold text-[#111827] mb-1.5"
                      >
                        Message
                      </label>
                      <textarea
                        ref={messageInputRef}
                        id={`${idPrefix}-message`}
                        name="message"
                        rows={4}
                        required
                        aria-invalid={Boolean(messageError)}
                        value={message}
                        placeholder="How can I help you?"
                        onFocus={() => handleFieldFocus("message")}
                        onBlur={() => handleFieldBlur("message")}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setMessage(nextVal);
                          if (!touched.message) {
                            setTouched((prev) => ({ ...prev, message: true }));
                          }
                          const nextValid =
                            Object.keys(
                              validateSimpleContactForm({ name, email, message: nextVal })
                            ).length === 0;
                          setMood(nextValid ? "ready" : "typing");
                        }}
                        className={`${inputBaseClass} min-h-[118px] resize-y ${
                          messageError
                            ? "border-[#e6192e]"
                            : "border-slate-200 focus:border-[#d91b2c]"
                        }`}
                      />
                      {messageError && (
                        <p
                          role="alert"
                          className="text-[11px] font-medium text-[#d91b2c] mt-1 mb-0"
                        >
                          {messageError}
                        </p>
                      )}
                    </div>

                    {submitError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-[#d91b2c] m-0"
                      >
                        {submitError}
                      </p>
                    )}

                    <div className="pt-1">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#e6192e] hover:bg-[#c81426] active:scale-[0.995] text-white text-sm font-semibold border-0 cursor-pointer shadow-[0_12px_26px_-12px_rgba(230,25,46,0.7)] transition-all disabled:opacity-60"
                      >
                        <span>{submitting ? "Sending..." : "Send Message"}</span>
                        <FiArrowRight aria-hidden="true" className="text-sm" />
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Direct Contact Pills Beneath Form Card */}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <a
                  href={`mailto:${displayEmail}`}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium !text-slate-700 hover:border-rose-300 hover:!text-[#c81e2b] shadow-[0_2px_8px_rgba(15,23,42,0.04)] no-underline transition-colors"
                >
                  <FiMail aria-hidden="true" className="text-sm text-[#d91b2c] shrink-0" />
                  <span>{displayEmail}</span>
                </a>
                <a
                  href={formatTelHref(displayPhone)}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium !text-slate-700 hover:border-rose-300 hover:!text-[#c81e2b] shadow-[0_2px_8px_rgba(15,23,42,0.04)] no-underline transition-colors tabular-nums"
                >
                  <FiPhone aria-hidden="true" className="text-sm text-[#d91b2c] shrink-0" />
                  <span>{displayPhone}</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}
