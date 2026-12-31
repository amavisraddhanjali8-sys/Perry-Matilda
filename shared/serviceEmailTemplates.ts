export const LIFECYCLE_EMAIL_EVENTS = [
  "CUSTOMER_ACKNOWLEDGEMENT",
  "ADMIN_NOTIFICATION",
  "DEPARTMENT_NOTIFICATION",
  "STAFF_ASSIGNMENT",
  "ADDITIONAL_INFO_REQUEST",
  "QUOTATION_NOTIFICATION",
  "PAYMENT_CONFIRMATION",
  "APPOINTMENT_CONFIRMATION",
  "APPOINTMENT_RESCHEDULED",
  "APPOINTMENT_CANCELLED",
  "DELIVERY_UPDATE",
  "COMPLETION_NOTIFICATION",
  "WARRANTY_UPDATE",
  "COMPLAINT_UPDATE",
  "REFUND_NOTIFICATION",
  "FEEDBACK_REQUEST",
] as const;

export type LifecycleEmailEvent = (typeof LIFECYCLE_EMAIL_EVENTS)[number];

export interface LifecycleEmailTemplateMeta {
  key: LifecycleEmailEvent;
  label: string;
  audience: "customer" | "company" | "staff";
  subjectTemplate: string;
  headline: string;
  summary: string;
  accentColor: string;
  ctaLabel: string;
}

export const LIFECYCLE_EMAIL_TEMPLATES: Record<LifecycleEmailEvent, LifecycleEmailTemplateMeta> = {
  CUSTOMER_ACKNOWLEDGEMENT: {
    key: "CUSTOMER_ACKNOWLEDGEMENT",
    label: "Customer Acknowledgement",
    audience: "customer",
    subjectTemplate: "We received your request {{referenceCode}}",
    headline: "Request received",
    summary: "Our team is reviewing your details and will reply shortly.",
    accentColor: "#0e4b5d",
    ctaLabel: "Track request",
  },
  ADMIN_NOTIFICATION: {
    key: "ADMIN_NOTIFICATION",
    label: "Admin Notification",
    audience: "company",
    subjectTemplate: "New service request {{referenceCode}} — {{serviceTitle}}",
    headline: "New customer request",
    summary: "A new request is ready for triage and assignment.",
    accentColor: "#0c3c4b",
    ctaLabel: "Open admin queue",
  },
  DEPARTMENT_NOTIFICATION: {
    key: "DEPARTMENT_NOTIFICATION",
    label: "Department Alert",
    audience: "company",
    subjectTemplate: "[Dept] {{serviceTitle}} — {{referenceCode}}",
    headline: "Assigned to your department",
    summary: "Please review scope and confirm SLA ownership.",
    accentColor: "#0f766e",
    ctaLabel: "Review request",
  },
  STAFF_ASSIGNMENT: {
    key: "STAFF_ASSIGNMENT",
    label: "Staff Assignment",
    audience: "staff",
    subjectTemplate: "Assigned to you: {{referenceCode}}",
    headline: "New work assignment",
    summary: "You have been assigned as the owner for this request.",
    accentColor: "#1d4ed8",
    ctaLabel: "Open work order",
  },
  ADDITIONAL_INFO_REQUEST: {
    key: "ADDITIONAL_INFO_REQUEST",
    label: "More Information Needed",
    audience: "customer",
    subjectTemplate: "Action needed for {{referenceCode}}",
    headline: "Additional details needed",
    summary: "Please share the requested details so we can proceed.",
    accentColor: "#b45309",
    ctaLabel: "Reply now",
  },
  QUOTATION_NOTIFICATION: {
    key: "QUOTATION_NOTIFICATION",
    label: "Quotation Ready",
    audience: "customer",
    subjectTemplate: "Your estimate is ready — {{referenceCode}}",
    headline: "Estimate ready",
    summary: "Review the itemized estimate and confirm when ready.",
    accentColor: "#0e4b5d",
    ctaLabel: "View estimate",
  },
  PAYMENT_CONFIRMATION: {
    key: "PAYMENT_CONFIRMATION",
    label: "Payment Confirmation",
    audience: "customer",
    subjectTemplate: "Payment confirmed — {{referenceCode}}",
    headline: "Payment received",
    summary: "Your payment receipt has been recorded.",
    accentColor: "#047857",
    ctaLabel: "View receipt",
  },
  APPOINTMENT_CONFIRMATION: {
    key: "APPOINTMENT_CONFIRMATION",
    label: "Appointment Confirmed",
    audience: "customer",
    subjectTemplate: "Visit confirmed — {{referenceCode}}",
    headline: "Appointment confirmed",
    summary: "Our team is scheduled to visit at your chosen window.",
    accentColor: "#0f766e",
    ctaLabel: "View visit",
  },
  APPOINTMENT_RESCHEDULED: {
    key: "APPOINTMENT_RESCHEDULED",
    label: "Appointment Rescheduled",
    audience: "customer",
    subjectTemplate: "Visit updated — {{referenceCode}}",
    headline: "Appointment rescheduled",
    summary: "Your appointment date or window has been updated.",
    accentColor: "#0369a1",
    ctaLabel: "View schedule",
  },
  APPOINTMENT_CANCELLED: {
    key: "APPOINTMENT_CANCELLED",
    label: "Appointment Cancelled",
    audience: "customer",
    subjectTemplate: "Visit cancelled — {{referenceCode}}",
    headline: "Appointment cancelled",
    summary: "Your scheduled visit has been cancelled as requested.",
    accentColor: "#be123c",
    ctaLabel: "Rebook visit",
  },
  DELIVERY_UPDATE: {
    key: "DELIVERY_UPDATE",
    label: "Delivery Update",
    audience: "customer",
    subjectTemplate: "Delivery update — {{referenceCode}}",
    headline: "Delivery status update",
    summary: "Track the latest progress for your delivery.",
    accentColor: "#4338ca",
    ctaLabel: "Track delivery",
  },
  COMPLETION_NOTIFICATION: {
    key: "COMPLETION_NOTIFICATION",
    label: "Service Completed",
    audience: "customer",
    subjectTemplate: "Completed: {{referenceCode}}",
    headline: "Service completed",
    summary: "Your service request has been marked complete.",
    accentColor: "#047857",
    ctaLabel: "View summary",
  },
  WARRANTY_UPDATE: {
    key: "WARRANTY_UPDATE",
    label: "Warranty Update",
    audience: "customer",
    subjectTemplate: "Warranty update — {{referenceCode}}",
    headline: "Warranty review update",
    summary: "There is a new update on your warranty claim.",
    accentColor: "#0e4b5d",
    ctaLabel: "View claim",
  },
  COMPLAINT_UPDATE: {
    key: "COMPLAINT_UPDATE",
    label: "Complaint Update",
    audience: "customer",
    subjectTemplate: "Case update — {{referenceCode}}",
    headline: "Support case update",
    summary: "Our care team posted an update on your case.",
    accentColor: "#7c2d12",
    ctaLabel: "Open case",
  },
  REFUND_NOTIFICATION: {
    key: "REFUND_NOTIFICATION",
    label: "Refund Update",
    audience: "customer",
    subjectTemplate: "Refund status — {{referenceCode}}",
    headline: "Refund update",
    summary: "Your refund status has been updated.",
    accentColor: "#0f766e",
    ctaLabel: "Check status",
  },
  FEEDBACK_REQUEST: {
    key: "FEEDBACK_REQUEST",
    label: "Feedback Request",
    audience: "customer",
    subjectTemplate: "How did we do? — {{referenceCode}}",
    headline: "Share your feedback",
    summary: "Tell us how your Perry Matilda experience went.",
    accentColor: "#0e4b5d",
    ctaLabel: "Rate service",
  },
};

export interface LifecycleEmailPayload {
  referenceCode: string;
  serviceTitle: string;
  recipientName?: string;
  statusLabel?: string;
  note?: string;
  actionUrl?: string;
  details?: Array<{ label: string; value: string }>;
}

export function escapeEmailHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeEmailUrl(raw: string | undefined): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "#";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "#";
  } catch {
    return "#";
  }
}

export function computeRetryDelayMs(attempt: number): number {
  const scheduleMinutes = [1, 5, 15, 60, 360];
  const mins = scheduleMinutes[Math.min(Math.max(0, attempt - 1), scheduleMinutes.length - 1)];
  return mins * 60 * 1000;
}

export function renderLifecycleEmail(
  eventKey: LifecycleEmailEvent,
  payload: LifecycleEmailPayload
): { subject: string; html: string; text: string } {
  const meta = LIFECYCLE_EMAIL_TEMPLATES[eventKey];
  const ref = payload.referenceCode || "PM-REF";
  const title = payload.serviceTitle || "Service Request";

  const subject = meta.subjectTemplate
    .replace(/\{\{referenceCode\}\}/g, ref.replace(/[\r\n]/g, " "))
    .replace(/\{\{serviceTitle\}\}/g, title.replace(/[\r\n]/g, " "));

  const safeHref = safeEmailUrl(payload.actionUrl);
  const details = (payload.details || []).filter(
    (d) => d.label && d.value !== undefined && String(d.value).trim() !== ""
  );

  const detailRowsHtml = details
    .map(
      (d, idx) => `
      <tr>
        <td style="padding:10px 14px;background:${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};border-bottom:1px solid #e2e8f0;font-size:12px;font-weight:700;color:#475569;width:38%;vertical-align:top;">${escapeEmailHtml(d.label)}</td>
        <td style="padding:10px 14px;background:${idx % 2 === 0 ? "#ffffff" : "#f8fafc"};border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;vertical-align:top;">${escapeEmailHtml(d.value)}</td>
      </tr>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:${meta.accentColor};padding:24px 28px;color:#ffffff;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;opacity:0.85;">Perry Matilda</div>
              <h1 style="margin:8px 0 0;font-size:22px;font-weight:800;line-height:1.25;">${escapeEmailHtml(meta.headline)}</h1>
              <div style="margin-top:8px;font-size:13px;opacity:0.92;">Ref: <strong>${escapeEmailHtml(ref)}</strong> · ${escapeEmailHtml(title)}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;">
              ${payload.recipientName ? `<p style="margin:0 0 10px;font-size:14px;color:#0f172a;">Hi ${escapeEmailHtml(payload.recipientName)},</p>` : ""}
              <p style="margin:0 0 16px;font-size:14px;color:#334155;line-height:1.55;">${escapeEmailHtml(payload.note || meta.summary)}</p>
              ${payload.statusLabel ? `<div style="display:inline-block;padding:5px 12px;border-radius:999px;background:#f1f5f9;border:1px solid #cbd5e1;font-size:12px;font-weight:700;color:#0f172a;margin-bottom:18px;">Status: ${escapeEmailHtml(payload.statusLabel)}</div>` : ""}
              ${details.length > 0 ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:20px;">${detailRowsHtml}</table>` : ""}
              ${safeHref !== "#" ? `<div style="margin:20px 0 6px;"><a href="${escapeEmailHtml(safeHref)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:${meta.accentColor};color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;">${escapeEmailHtml(meta.ctaLabel)}</a></div>` : ""}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
              Perry Matilda · Furniture &amp; Interior Solutions
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    `Perry Matilda — ${meta.headline}`,
    `Reference: ${ref}`,
    `Service: ${title}`,
    payload.recipientName ? `Hi ${payload.recipientName},` : "",
    payload.note || meta.summary,
    payload.statusLabel ? `Status: ${payload.statusLabel}` : "",
    ...details.map((d) => `${d.label}: ${d.value}`),
    safeHref !== "#" ? `${meta.ctaLabel}: ${safeHref}` : "",
  ].filter(Boolean);

  return { subject, html, text: textLines.join("\n") };
}
