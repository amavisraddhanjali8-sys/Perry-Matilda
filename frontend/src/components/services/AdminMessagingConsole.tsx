import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { App as AntdApp } from "antd";
import {
  CheckCircle2,
  Lock,
  Mail,
  MessageSquare,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
} from "lucide-react";
import {
  adminFetchEmailQueue,
  adminFetchEmailTemplates,
  adminFetchMessageInbox,
  adminProcessEmailQueue,
  adminRetryEmailJob,
  adminSendSmtpTest,
  adminVerifySmtp,
  fetchRequestMessages,
  postRequestMessage,
  type EmailQueueSnapshotDto,
  type EmailTemplatePreviewDto,
} from "../../lib/serviceCentreApi";
import type {
  MessageInboxThread,
  MessageVisibility,
  ServiceRequestMessageRecord,
} from "../../../../shared/formEngine/builderSchema";

const STAFF_EMAIL_EVENT_OPTIONS = [
  { key: "ADDITIONAL_INFO_REQUEST", label: "Additional info request" },
  { key: "QUOTATION_NOTIFICATION", label: "Quotation notification" },
  { key: "APPOINTMENT_CONFIRMATION", label: "Appointment confirmation" },
  { key: "APPOINTMENT_RESCHEDULED", label: "Appointment rescheduled" },
  { key: "DELIVERY_UPDATE", label: "Delivery update" },
  { key: "COMPLETION_NOTIFICATION", label: "Completion notice" },
  { key: "COMPLAINT_UPDATE", label: "Complaint update" },
  { key: "WARRANTY_UPDATE", label: "Warranty update" },
  { key: "REFUND_NOTIFICATION", label: "Refund notice" },
  { key: "FEEDBACK_REQUEST", label: "Feedback request" },
];

export default function AdminMessagingConsole() {
  const { message } = AntdApp.useApp();
  const [section, setSection] = useState<"threads" | "queue" | "templates">("threads");

  // Threads state
  const [threads, setThreads] = useState<MessageInboxThread[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRef, setSelectedRef] = useState<string>("");
  const [messages, setMessages] = useState<ServiceRequestMessageRecord[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Composer state
  const [visibility, setVisibility] = useState<MessageVisibility>("CUSTOMER");
  const [body, setBody] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [emailEventKey, setEmailEventKey] = useState("ADDITIONAL_INFO_REQUEST");
  const [sending, setSending] = useState(false);

  // Email queue & templates state
  const [queue, setQueue] = useState<EmailQueueSnapshotDto | null>(null);
  const [templates, setTemplates] = useState<EmailTemplatePreviewDto[]>([]);
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string>("");
  const [testEmailTo, setTestEmailTo] = useState("");
  const [busyEmailAction, setBusyEmailAction] = useState("");

  const loadInbox = useCallback(async () => {
    setLoadingThreads(true);
    try {
      const list = (await adminFetchMessageInbox()) || [];
      setThreads(list);
      setSelectedRef((prev) => prev || list[0]?.referenceCode || "");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load conversations.");
    } finally {
      setLoadingThreads(false);
    }
  }, [message]);

  const loadMessages = useCallback(
    async (ref: string) => {
      if (!ref) return;
      setLoadingMessages(true);
      try {
        const list = (await fetchRequestMessages(ref)) || [];
        setMessages(list);
      } catch (err) {
        message.error(err instanceof Error ? err.message : "Could not load messages.");
      } finally {
        setLoadingMessages(false);
      }
    },
    [message]
  );

  const loadQueue = useCallback(async () => {
    try {
      const snap = await adminFetchEmailQueue();
      setQueue(snap);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load email queue.");
    }
  }, [message]);

  const loadTemplates = useCallback(async () => {
    try {
      const list = (await adminFetchEmailTemplates()) || [];
      setTemplates(list);
      setSelectedTemplateKey((prev) => prev || list[0]?.key || "");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not load templates.");
    }
  }, [message]);

  useEffect(() => {
    void loadInbox();
    void loadQueue();
    void loadTemplates();
  }, [loadInbox, loadQueue, loadTemplates]);

  useEffect(() => {
    if (selectedRef) void loadMessages(selectedRef);
  }, [selectedRef, loadMessages]);

  const filteredThreads = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.referenceCode.toLowerCase().includes(q) ||
        t.contactName.toLowerCase().includes(q) ||
        t.serviceTitle.toLowerCase().includes(q)
    );
  }, [threads, searchTerm]);

  const selectedThread = threads.find((t) => t.referenceCode === selectedRef) || null;
  const activeTemplate = templates.find((t) => t.key === selectedTemplateKey) || null;

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRef || !body.trim()) return;
    setSending(true);
    try {
      await postRequestMessage(selectedRef, {
        body: body.trim(),
        visibility,
        sendEmail: visibility === "CUSTOMER" && sendEmail,
        emailEventKey: visibility === "CUSTOMER" && sendEmail ? emailEventKey : undefined,
      });
      setBody("");
      message.success(
        visibility === "INTERNAL"
          ? "Internal note saved."
          : sendEmail
          ? "Message sent and email queued."
          : "Customer message saved."
      );
      await Promise.all([loadMessages(selectedRef), loadInbox(), loadQueue()]);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  };

  const handleProcessQueue = async () => {
    setBusyEmailAction("process");
    try {
      const stats = await adminProcessEmailQueue();
      if (stats) {
        message.success(`Processed ${stats.processed} (${stats.sent} sent, ${stats.retried} retried).`);
      } else {
        message.success("Queue processed.");
      }
      await loadQueue();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Queue run failed.");
    } finally {
      setBusyEmailAction("");
    }
  };

  const handleRetryJob = async (jobId: string) => {
    setBusyEmailAction(jobId);
    try {
      await adminRetryEmailJob(jobId);
      message.success("Job reset for retry.");
      await loadQueue();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Retry failed.");
    } finally {
      setBusyEmailAction("");
    }
  };

  const handleVerifySmtp = async () => {
    setBusyEmailAction("verify");
    try {
      const res = await adminVerifySmtp();
      if (res?.ok) message.success(res.message);
      else message.warning(res?.message || "SMTP check did not confirm delivery.");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "SMTP verify failed.");
    } finally {
      setBusyEmailAction("");
    }
  };

  const handleSendTest = async (e: FormEvent) => {
    e.preventDefault();
    if (!testEmailTo.trim()) return;
    setBusyEmailAction("test");
    try {
      const res = await adminSendSmtpTest(testEmailTo.trim());
      if (res?.ok) message.success(res.message);
      else message.warning(res?.message || "Test email did not confirm delivery.");
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Test email failed.");
    } finally {
      setBusyEmailAction("");
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
          {(
            [
              ["threads", "Conversations", MessageSquare],
              ["queue", "Email queue", Mail],
              ["templates", "Templates", CheckCircle2],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md border-0 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                section === key
                  ? "bg-white text-slate-900 shadow-sm"
                  : "bg-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            void loadInbox();
            void loadQueue();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* 1. CONVERSATIONS & INTERNAL NOTES */}
      {section === "threads" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Request inbox list */}
          <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="p-3 border-b border-slate-200 relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-6 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search reference or name..."
                className="w-full rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-white"
              />
            </div>
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {loadingThreads ? (
                <div className="p-6 text-center text-xs text-slate-500">Loading threads...</div>
              ) : filteredThreads.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No service requests yet. New requests appear here for messaging and internal notes.
                </div>
              ) : (
                filteredThreads.map((t) => {
                  const active = t.referenceCode === selectedRef;
                  return (
                    <button
                      key={t.referenceCode}
                      type="button"
                      onClick={() => setSelectedRef(t.referenceCode)}
                      className={`w-full text-left px-4 py-3 border-0 cursor-pointer transition-colors ${
                        active ? "bg-slate-900 text-white" : "bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold truncate">
                          {t.referenceCode}
                        </span>
                        <span
                          className={`text-[11px] tabular-nums ${
                            active ? "text-slate-300" : "text-slate-500"
                          }`}
                        >
                          {t.messageCount} public · {t.internalNoteCount} note
                        </span>
                      </div>
                      <div
                        className={`mt-0.5 text-xs font-medium truncate ${
                          active ? "text-slate-100" : "text-slate-900"
                        }`}
                      >
                        {t.contactName} · {t.serviceTitle}
                      </div>
                      <div
                        className={`mt-0.5 text-[11px] truncate ${
                          active ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {t.lastMessagePreview}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Active conversation thread + composer */}
          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
            {!selectedThread ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Select a request thread to message the customer or record internal notes.
              </div>
            ) : (
              <>
                <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 m-0">
                      {selectedThread.referenceCode} · {selectedThread.serviceTitle}
                    </h3>
                    <div className="text-xs text-slate-500">
                      {selectedThread.contactName} · {selectedThread.contactEmail} · {selectedThread.status}
                    </div>
                  </div>
                </div>

                {/* Message history */}
                <div className="p-5 space-y-3 max-h-[420px] overflow-y-auto bg-slate-50/40">
                  {loadingMessages ? (
                    <div className="text-center text-xs text-slate-500 py-8">Loading messages...</div>
                  ) : messages.length === 0 ? (
                    <div className="text-center text-xs text-slate-500 py-8">
                      No messages yet. Post a customer update or an internal staff note below.
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isInternal = m.visibility === "INTERNAL";
                      const isCustomer = m.senderRole === "CUSTOMER";
                      return (
                        <div
                          key={m.id}
                          className={`rounded-xl border px-4 py-3 text-xs space-y-1 ${
                            isInternal
                              ? "border-amber-200 bg-amber-50/70"
                              : isCustomer
                              ? "border-slate-200 bg-white"
                              : "border-sky-200 bg-sky-50/60"
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                            <span className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                              {isInternal && <Lock className="w-3 h-3 text-amber-700" aria-hidden="true" />}
                              <span>{m.senderName}</span>
                              <span className="font-normal text-slate-500">
                                · {isInternal ? "Internal note (staff only)" : isCustomer ? "Customer" : "Customer update"}
                              </span>
                            </span>
                            <span className="tabular-nums text-slate-500">
                              {new Date(m.createdAt).toLocaleString()}
                              {m.emailEventKey ? ` · Email queued` : ""}
                            </span>
                          </div>
                          <p className="text-slate-800 whitespace-pre-wrap m-0 leading-relaxed">
                            {m.body}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Composer */}
                <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-200 space-y-3 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setVisibility("CUSTOMER")}
                        className={`px-3 py-1 text-xs font-semibold rounded-md border-0 cursor-pointer whitespace-nowrap ${
                          visibility === "CUSTOMER"
                            ? "bg-white text-slate-900 shadow-sm"
                            : "bg-transparent text-slate-600"
                        }`}
                      >
                        Customer message
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibility("INTERNAL")}
                        className={`px-3 py-1 text-xs font-semibold rounded-md border-0 cursor-pointer whitespace-nowrap inline-flex items-center gap-1 ${
                          visibility === "INTERNAL"
                            ? "bg-amber-100 text-amber-900 shadow-sm"
                            : "bg-transparent text-slate-600"
                        }`}
                      >
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>Internal note</span>
                      </button>
                    </div>

                    {visibility === "CUSTOMER" && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <label className="inline-flex items-center gap-1.5 text-slate-700 font-medium cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sendEmail}
                            onChange={(e) => setSendEmail(e.target.checked)}
                          />
                          <span>Queue email</span>
                        </label>
                        {sendEmail && (
                          <select
                            aria-label="Email template"
                            value={emailEventKey}
                            onChange={(e) => setEmailEventKey(e.target.value)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs bg-white text-slate-800"
                          >
                            {STAFF_EMAIL_EVENT_OPTIONS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                  </div>

                  <textarea
                    rows={3}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder={
                      visibility === "INTERNAL"
                        ? "Private team note (never visible to customers)..."
                        : "Write an update for the customer..."
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 bg-white resize-y"
                  />

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={sending || !body.trim()}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border-0 text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
                        visibility === "INTERNAL"
                          ? "bg-amber-700 hover:bg-amber-800"
                          : "bg-[#0e4b5d] hover:bg-[#09323e]"
                      }`}
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {sending
                          ? "Sending..."
                          : visibility === "INTERNAL"
                          ? "Save internal note"
                          : "Send update"}
                      </span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* 2. DURABLE EMAIL QUEUE & SMTP CONTROLS */}
      {section === "queue" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["Pending", queue?.counts.pending ?? 0],
              ["Sent", queue?.counts.sent ?? 0],
              ["Failed", queue?.counts.failed ?? 0],
              ["Suppressed", queue?.counts.suppressed ?? 0],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-xl border border-slate-200 bg-white px-4 py-3">
                <div className="text-[11px] font-medium text-slate-500">{label}</div>
                <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">{val}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-900">
                {queue?.smtpConfigured ? "SMTP configured" : "SMTP not configured"}
              </span>
              {queue?.smtpHost ? ` · ${queue.smtpHost}` : ""}
              {queue?.smtpFrom ? ` · From ${queue.smtpFrom}` : ""}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busyEmailAction !== ""}
                onClick={() => void handleVerifySmtp()}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {busyEmailAction === "verify" ? "Checking..." : "Verify SMTP"}
              </button>
              <button
                type="button"
                disabled={busyEmailAction !== ""}
                onClick={() => void handleProcessQueue()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border-0 bg-[#0e4b5d] hover:bg-[#09323e] text-xs font-semibold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busyEmailAction === "process" ? "Running..." : "Process queue"}</span>
              </button>
              <form onSubmit={handleSendTest} className="inline-flex items-center gap-1.5">
                <input
                  type="email"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder="Test recipient email"
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs bg-white w-48"
                />
                <button
                  type="submit"
                  disabled={busyEmailAction !== "" || !testEmailTo.trim()}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  Send test
                </button>
              </form>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Event</th>
                  <th className="px-4 py-3 font-semibold">Recipient</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Attempts</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(queue?.jobs || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Queue is empty. Emails appear here automatically when requests submit or messages queue an email.
                    </td>
                  </tr>
                ) : (
                  (queue?.jobs || []).map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">{job.eventKey}</td>
                      <td className="px-4 py-3 text-slate-600">{job.toEmail}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {job.status}
                        {job.lastError ? ` · ${job.lastError.slice(0, 60)}` : ""}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {job.attempts}/{job.maxAttempts}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-500">
                        {new Date(job.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {job.status === "FAILED" && (
                          <button
                            type="button"
                            disabled={busyEmailAction !== ""}
                            onClick={() => void handleRetryJob(job.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" aria-hidden="true" />
                            <span>Retry</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. 16 LIFECYCLE EMAIL TEMPLATES (Sandboxed HTML preview) */}
      {section === "templates" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <aside className="lg:col-span-4 rounded-xl border border-slate-200 bg-white divide-y divide-slate-100 max-h-[620px] overflow-y-auto">
            {templates.map((tpl) => {
              const active = tpl.key === selectedTemplateKey;
              return (
                <button
                  key={tpl.key}
                  type="button"
                  onClick={() => setSelectedTemplateKey(tpl.key)}
                  className={`w-full text-left px-4 py-3 border-0 cursor-pointer transition-colors ${
                    active ? "bg-slate-900 text-white" : "bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{tpl.label}</div>
                  <div className={`text-[11px] truncate ${active ? "text-slate-300" : "text-slate-500"}`}>
                    {tpl.recipientRole} · {tpl.key}
                  </div>
                </button>
              );
            })}
          </aside>

          <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
            {!activeTemplate ? (
              <div className="p-8 text-center text-xs text-slate-500">Select a template to preview.</div>
            ) : (
              <>
                <div className="px-5 py-3 border-b border-slate-200">
                  <div className="text-xs font-semibold text-slate-900">{activeTemplate.previewSubject}</div>
                  <div className="text-[11px] text-slate-500">Sandboxed HTML preview</div>
                </div>
                <iframe
                  title={activeTemplate.label}
                  sandbox=""
                  srcDoc={activeTemplate.previewHtml}
                  className="w-full h-[540px] border-0 bg-slate-50"
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
