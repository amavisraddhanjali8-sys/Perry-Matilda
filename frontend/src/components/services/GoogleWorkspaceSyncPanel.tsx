import React, { useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  LogOut,
  Mail,
  RefreshCw,
  X,
} from "lucide-react";
import GoogleSignInButton from "../GoogleSignInButton";
import {
  createServiceRequestCalendarEvent,
  fetchCalendarBusyEventsForDate,
  getWorkspaceAccessToken,
  getWorkspaceUser,
  initWorkspaceAuth,
  sendServiceRequestGmail,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
} from "../../services/googleWorkspaceService";
import {
  buildServiceCalendarIcs,
  buildServiceChecklistItems,
} from "../../../../shared/serviceDiscoveryHelpers";
import type { CalendarBusyRange } from "../../../../shared/siteVisitSchedulerHelpers";

interface GoogleWorkspaceSyncPanelProps {
  serviceTitle: string;
  serviceCategory?: string;
  requiresSiteVisit?: boolean;
  referenceCode?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  location?: string;
  answers?: Record<string, unknown>;
  companyEmail?: string;
  trackingUrl?: string;
}

type PendingWorkspaceAction = "CALENDAR" | "GMAIL" | "BOTH" | null;

function defaultTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export const GoogleWorkspaceSyncPanel: React.FC<GoogleWorkspaceSyncPanelProps> = ({
  serviceTitle,
  serviceCategory,
  requiresSiteVisit,
  referenceCode,
  customerName,
  customerEmail,
  customerPhone,
  location,
  answers,
  companyEmail = "innovistametal@gmail.com",
  trackingUrl,
}) => {
  const [wsUser, setWsUser] = useState<User | null>(() => getWorkspaceUser());
  const [hasToken, setHasToken] = useState<boolean>(() => Boolean(getWorkspaceAccessToken()));
  const [signingIn, setSigningIn] = useState(false);

  const [selectedDate, setSelectedDate] = useState<string>(defaultTomorrowIso);
  const [selectedTime, setSelectedTime] = useState<string>("10:30");
  const [recipientEmail, setRecipientEmail] = useState<string>(customerEmail || "");
  const [includeCompanyCopy, setIncludeCompanyCopy] = useState<boolean>(true);

  const [busySlots, setBusySlots] = useState<CalendarBusyRange[]>([]);
  const [loadingBusy, setLoadingBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingWorkspaceAction>(null);
  const [executing, setExecuting] = useState(false);

  const [statusNotice, setStatusNotice] = useState<{
    type: "success" | "error";
    text: string;
    calendarLink?: string;
  } | null>(null);

  useEffect(() => {
    if (customerEmail && !recipientEmail) {
      setRecipientEmail(customerEmail);
    }
  }, [customerEmail, recipientEmail]);

  useEffect(() => {
    const unsub = initWorkspaceAuth(
      (user) => {
        setWsUser(user);
        setHasToken(true);
        if (!recipientEmail && user.email) {
          setRecipientEmail(user.email);
        }
      },
      () => {
        setWsUser(null);
        setHasToken(false);
        setBusySlots([]);
      }
    );
    return unsub;
  }, [recipientEmail]);

  const checklist = useMemo(
    () =>
      buildServiceChecklistItems({
        serviceTitle,
        category: serviceCategory,
        requiresSiteVisit,
        referenceCode,
        location,
        answers,
      }),
    [serviceTitle, serviceCategory, requiresSiteVisit, referenceCode, location, answers]
  );

  const loadBusyForDate = async (dateStr: string) => {
    if (!getWorkspaceAccessToken()) return;
    setLoadingBusy(true);
    try {
      const items = await fetchCalendarBusyEventsForDate(dateStr);
      setBusySlots(items);
    } catch (err) {
      setStatusNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Could not check Google Calendar availability.",
      });
    } finally {
      setLoadingBusy(false);
    }
  };

  useEffect(() => {
    if (hasToken && selectedDate) {
      void loadBusyForDate(selectedDate);
    }
  }, [hasToken, selectedDate]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setStatusNotice(null);
    try {
      const res = await signInWithGoogleWorkspace();
      setWsUser(res.user);
      setHasToken(true);
      if (!recipientEmail && res.user.email) {
        setRecipientEmail(res.user.email);
      }
      await loadBusyForDate(selectedDate);
    } catch (err) {
      setStatusNotice({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Google sign-in was cancelled or blocked by the browser.",
      });
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleWorkspace();
    setWsUser(null);
    setHasToken(false);
    setBusySlots([]);
    setStatusNotice(null);
  };

  const handleDownloadIcs = () => {
    const ics = buildServiceCalendarIcs({
      serviceTitle,
      referenceCode,
      date: selectedDate,
      slotTime: selectedTime,
      location,
      checklist,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(referenceCode || serviceTitle)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}-schedule.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const executeConfirmedAction = async () => {
    if (!pendingAction) return;
    setExecuting(true);
    setStatusNotice(null);
    try {
      const targetEmail = (recipientEmail || wsUser?.email || "").trim();
      let calendarLink: string | undefined;
      const doneParts: string[] = [];

      if (pendingAction === "CALENDAR" || pendingAction === "BOTH") {
        const calRes = await createServiceRequestCalendarEvent({
          serviceTitle,
          category: serviceCategory,
          referenceCode,
          date: selectedDate,
          slotTime: selectedTime,
          customerName: customerName || wsUser?.displayName || undefined,
          customerEmail: targetEmail || undefined,
          customerPhone,
          location,
          checklist,
          companyEmail: includeCompanyCopy ? companyEmail : undefined,
        });
        calendarLink = calRes.htmlLink;
        doneParts.push("Google Calendar event with checklist created");
      }

      if (pendingAction === "GMAIL" || pendingAction === "BOTH") {
        if (!targetEmail || !targetEmail.includes("@")) {
          throw new Error("Enter a valid recipient email address before sending via Gmail.");
        }
        await sendServiceRequestGmail({
          to: targetEmail,
          cc: includeCompanyCopy ? companyEmail : undefined,
          serviceTitle,
          category: serviceCategory,
          referenceCode,
          date: selectedDate,
          slotTime: selectedTime,
          customerName: customerName || wsUser?.displayName || undefined,
          customerPhone,
          location,
          checklist,
          trackingUrl,
        });
        doneParts.push(`Gmail confirmation sent to ${targetEmail}`);
      }

      setStatusNotice({
        type: "success",
        text: `${doneParts.join(" · ")}.`,
        calendarLink,
      });
      setPendingAction(null);
      if (pendingAction === "CALENDAR" || pendingAction === "BOTH") {
        void loadBusyForDate(selectedDate);
      }
    } catch (err) {
      setStatusNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Google Workspace action failed.",
      });
      setPendingAction(null);
    } finally {
      setExecuting(false);
    }
  };

  return (
    <section
      aria-label="Google Calendar, Gmail & Preparation Checklist"
      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-teal-700 m-0">
            Google Calendar · Gmail · Preparation Checklist
          </p>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 m-0 mt-0.5">
            Schedule &amp; Send Confirmation via Google Workspace
          </h3>
        </div>
        <button
          type="button"
          onClick={handleDownloadIcs}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Download .ics Checklist
        </button>
      </div>

      {/* Checklist preview */}
      <div className="rounded-xl bg-white border border-slate-200 p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-2">
          <ClipboardList className="w-4 h-4 text-teal-700" aria-hidden="true" />
          <span>Structured Service Checklist (included in Calendar &amp; Email)</span>
        </div>
        <ol className="m-0 pl-4 space-y-1 text-xs text-slate-600 list-decimal">
          {checklist.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ol>
      </div>

      {!hasToken ? (
        <div className="rounded-xl bg-white border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-sm font-semibold text-slate-900 m-0">
              Connect Google to check calendar availability &amp; send confirmations
            </p>
            <p className="text-xs text-slate-600 m-0">
              With your permission, connecting unlocks live Google Calendar busy-slot checks, one-click appointment creation with reminders, and direct Gmail confirmations.
            </p>
          </div>
          <div className="shrink-0">
            <GoogleSignInButton onClick={handleSignIn} loading={signingIn} />
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
            <span>
              Connected as <strong className="text-slate-900">{wsUser?.email || "Google Account"}</strong>
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1 text-slate-600 hover:text-rose-700 font-semibold cursor-pointer bg-transparent border-0 p-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Disconnect
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Preferred Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Start Time (Asia/Colombo)
              </label>
              <select
                value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                {["09:00", "10:30", "12:00", "14:00", "15:30", "17:00"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Confirmation Email
              </label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeCompanyCopy}
                onChange={(e) => setIncludeCompanyCopy(e.target.checked)}
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>Copy Perry Matilda Service Desk ({companyEmail})</span>
            </label>
            <button
              type="button"
              onClick={() => void loadBusyForDate(selectedDate)}
              disabled={loadingBusy}
              className="inline-flex items-center gap-1 text-teal-800 hover:underline font-semibold bg-transparent border-0 p-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingBusy ? "animate-spin" : ""}`} />
              {loadingBusy
                ? "Checking Calendar…"
                : busySlots.length === 0
                ? "Calendar open on this date"
                : `${busySlots.length} existing event(s) on ${selectedDate}`}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setPendingAction("BOTH")}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0c3c4b] hover:bg-[#082c37] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Add to Calendar &amp; Send Gmail
            </button>
            <button
              type="button"
              onClick={() => setPendingAction("CALENDAR")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Calendar Event Only
            </button>
            <button
              type="button"
              onClick={() => setPendingAction("GMAIL")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              Send Gmail Only
            </button>
          </div>
        </div>
      )}

      {statusNotice && (
        <div
          role={statusNotice.type === "error" ? "alert" : "status"}
          className={`rounded-xl border px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 ${
            statusNotice.type === "error"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-teal-50 border-teal-200 text-teal-900"
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {statusNotice.type === "error" ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            )}
            {statusNotice.text}
          </span>
          {statusNotice.calendarLink && (
            <a
              href={statusNotice.calendarLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-teal-800 hover:underline"
            >
              Open in Google Calendar
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Mandatory explicit user confirmation modal before any Calendar/Gmail mutation */}
      {pendingAction && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workspace-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 id="workspace-confirm-title" className="text-base font-bold text-slate-900 m-0">
                  Confirm Google Workspace Action
                </h4>
                <p className="text-xs text-slate-600 m-0 mt-1">
                  Please review what will be created or sent using your connected Google account.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                onClick={() => setPendingAction(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer border-0 bg-transparent"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs text-slate-700">
              {(pendingAction === "CALENDAR" || pendingAction === "BOTH") && (
                <div>
                  <strong className="text-slate-900">Google Calendar Event:</strong>{" "}
                  {serviceTitle} on {selectedDate} at {selectedTime} (Asia/Colombo) with{" "}
                  {checklist.length} checklist items &amp; reminders.
                </div>
              )}
              {(pendingAction === "GMAIL" || pendingAction === "BOTH") && (
                <div>
                  <strong className="text-slate-900">Gmail Confirmation:</strong> Send summary &amp;
                  checklist to <strong>{recipientEmail || wsUser?.email || "recipient"}</strong>
                  {includeCompanyCopy ? ` (CC: ${companyEmail})` : ""}.
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={executing}
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={executing}
                onClick={() => void executeConfirmedAction()}
                className="px-4 py-2 rounded-lg bg-[#0c3c4b] hover:bg-[#082c37] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {executing ? "Processing…" : "Confirm & Proceed"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default GoogleWorkspaceSyncPanel;
