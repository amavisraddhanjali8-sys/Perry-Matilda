import nodemailer from "nodemailer";
import type {
  ServiceDefinitionRecord,
  ServiceRequestRecord,
} from "../../shared/serviceCentreHelpers.ts";
import { getDefaultCardConfig } from "../../shared/serviceCardConfig.ts";

// ============================================================================
// SERVICE REQUEST HTML EMAILS — REQUESTER CONFIRMATION & COMPANY NOTIFICATION
// Escapes ALL user-supplied values to prevent HTML/XSS injection.
// Uses real SMTP env vars (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, etc.).
// Never exposes secrets or claims delivery when SMTP is unconfigured.
// ============================================================================

export type EmailDispatchOutcome = "SENT" | "SMTP_NOT_CONFIGURED" | "FAILED";

export interface ServiceEmailStatusSummary {
  configured: boolean;
  host: string;
  port: number;
  secure: boolean;
  fromAddress: string;
  companyRecipientConfigured: boolean;
  companyRecipientLabel: string;
  setupNote: string;
}

export interface ServiceSubmissionEmailResult {
  requesterStatus: EmailDispatchOutcome;
  companyStatus: EmailDispatchOutcome;
  requesterMessageId?: string;
  companyMessageId?: string;
  note: string;
}

function escapeHtml(value: unknown): string {
  const str = String(value ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHex(value: string | undefined, fallback: string): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

function safeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "#";
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "#";
  } catch {
    return "#";
  }
}

function getAppBaseUrl(): string {
  const envUrl = (
    process.env.APP_URL ||
    process.env.PUBLIC_APP_URL ||
    process.env.VITE_APP_URL ||
    ""
  ).trim();
  return envUrl ? envUrl.replace(/\/+$/, "") : "";
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || "").trim();
  const portRaw = Number(process.env.SMTP_PORT || 465);
  const port = Number.isFinite(portRaw) && portRaw > 0 ? portRaw : 465;
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE !== "false" : port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").trim();
  const from = (
    process.env.SMTP_FROM ||
    process.env.EMAIL_FROM ||
    (user ? `"Perry Matilda" <${user}>` : "")
  ).trim();
  const companyTo = (
    process.env.COMPANY_NOTIFICATION_EMAIL ||
    process.env.SERVICE_CENTRE_EMAIL ||
    process.env.CONTACT_RECEIVER_EMAIL ||
    process.env.CONTACT_EMAIL ||
    user ||
    ""
  ).trim();

  const configured = Boolean(host && user && pass && from);
  return { configured, host, port, secure, user, pass, from, companyTo };
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "configured";
  return `${local.slice(0, 2)}***@${domain}`;
}

export function getServiceEmailSmtpStatus(): ServiceEmailStatusSummary {
  const cfg = getSmtpConfig();
  return {
    configured: cfg.configured,
    host: cfg.host || "Not configured",
    port: cfg.port,
    secure: cfg.secure,
    fromAddress: cfg.from || "Not configured",
    companyRecipientConfigured: Boolean(cfg.companyTo),
    companyRecipientLabel: cfg.companyTo ? maskEmail(cfg.companyTo) : "Not configured",
    setupNote: cfg.configured
      ? "SMTP is configured. Every submitted service request sends HTML confirmation to the requester and an alert to the company."
      : "Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and COMPANY_NOTIFICATION_EMAIL in your server environment to enable live email sending.",
  };
}

function buildFieldRowsHtml(
  service: ServiceDefinitionRecord,
  formData: Record<string, unknown>
): string {
  const entries: Array<{ label: string; value: string }> = [];
  for (const field of service.fields || []) {
    const raw = formData[field.name];
    if (raw === undefined || raw === null || String(raw).trim() === "") continue;
    const strVal = String(raw).trim();
    const matchedOpt = field.options?.find((o) => o.value === strVal);
    entries.push({ label: field.label, value: matchedOpt ? matchedOpt.label : strVal });
  }

  for (const [key, raw] of Object.entries(formData || {})) {
    if (raw === undefined || raw === null || String(raw).trim() === "") continue;
    if ((service.fields || []).some((f) => f.name === key)) continue;
    const prettyKey = key
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .replace(/^./, (c) => c.toUpperCase());
    entries.push({ label: prettyKey, value: String(raw).trim() });
  }

  if (entries.length === 0) {
    return `<tr><td colspan="2" style="padding:14px 16px;font-size:13px;color:#64748b;">No additional form details recorded.</td></tr>`;
  }

  return entries
    .map((entry, idx) => {
      const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
      return `
        <tr>
          <td style="padding:12px 16px;background:${bg};border-bottom:1px solid #e2e8f0;font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.03em;width:40%;vertical-align:top;">
            ${escapeHtml(entry.label)}
          </td>
          <td style="padding:12px 16px;background:${bg};border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;line-height:1.5;vertical-align:top;white-space:pre-line;">
            ${escapeHtml(entry.value)}
          </td>
        </tr>`;
    })
    .join("");
}

function buildTextSummary(service: ServiceDefinitionRecord, request: ServiceRequestRecord): string {
  const lines = [
    `Reference: ${request.referenceCode}`,
    `Service: ${service.title}`,
    `Name: ${request.contactName}`,
    `Email: ${request.contactEmail}`,
    request.contactPhone ? `Phone: ${request.contactPhone}` : "",
    request.location ? `Location: ${request.location}` : "",
    request.summary ? `Note: ${request.summary}` : "",
    "",
    "Submitted details:",
  ].filter(Boolean);

  for (const field of service.fields || []) {
    const raw = request.formData[field.name];
    if (raw === undefined || raw === null || String(raw).trim() === "") continue;
    const strVal = String(raw).trim();
    const matchedOpt = field.options?.find((o) => o.value === strVal);
    lines.push(`- ${field.label}: ${matchedOpt ? matchedOpt.label : strVal}`);
  }
  return lines.join("\n");
}

function getAccentColors(service: ServiceDefinitionRecord) {
  const cfg = service.cardConfig || getDefaultCardConfig(service.slug, service.title);
  const isLight =
    cfg.backgroundMode === "color" &&
    ["#ffffff", "#f8fafc", "#f1f5f9"].includes(cfg.bgColor.toLowerCase());
  const headerFrom = isLight ? "#0c3c4b" : safeHex(cfg.gradientFrom || cfg.bgColor, "#0c3c4b");
  const headerTo = isLight ? "#00a88f" : safeHex(cfg.gradientTo || cfg.bgColor, "#00a88f");
  const ctaBg = isLight ? "#0c3c4b" : safeHex(cfg.gradientFrom || cfg.bgColor, "#0c3c4b");
  return { headerFrom, headerTo, ctaBg };
}

export function renderRequesterConfirmationEmail(
  service: ServiceDefinitionRecord,
  request: ServiceRequestRecord
): { subject: string; html: string; text: string } {
  const { headerFrom, headerTo, ctaBg } = getAccentColors(service);
  const baseUrl = getAppBaseUrl();
  const statusHref = safeHttpUrl(
    baseUrl
      ? `${baseUrl}/services/status/${encodeURIComponent(request.referenceCode)}`
      : `/services/status/${encodeURIComponent(request.referenceCode)}`
  );
  const submittedAt = new Date(request.updatedAt || request.createdAt || Date.now()).toLocaleString(
    "en-GB",
    { dateStyle: "medium", timeStyle: "short" }
  );
  const firstName = (request.contactName || "there").trim().split(/\s+/)[0] || "there";
  const rowsHtml = buildFieldRowsHtml(service, request.formData || {});
  const subject = `Request Received: ${service.title} (${request.referenceCode}) — Perry Matilda`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;width:100%;background-color:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 18px 42px rgba(15,23,42,0.09);border:1px solid #e2e8f0;">
          <tr>
            <td style="background:linear-gradient(135deg,${headerFrom} 0%,${headerTo} 100%);padding:34px 32px 30px 32px;color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-size:12px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#ffffff;opacity:0.9;">
                    PERRY MATILDA &middot; SERVICE CENTRE
                  </td>
                  <td align="right">
                    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:rgba(255,255,255,0.2);color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.06em;">
                      REQUEST RECEIVED
                    </span>
                  </td>
                </tr>
              </table>
              <h1 style="margin:18px 0 8px 0;font-size:26px;font-weight:800;line-height:1.25;color:#ffffff;">
                Thank you, ${escapeHtml(firstName)}!
              </h1>
              <p style="margin:0;font-size:15px;line-height:1.55;color:#f1f5f9;">
                We have received your <strong>${escapeHtml(service.title)}</strong> request. Our team will review your details and reply with next steps.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:-18px;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 8px 20px rgba(15,23,42,0.06);">
                <tr>
                  <td style="padding:14px 20px;border-right:1px solid #e2e8f0;width:52%;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Reference Code</div>
                    <div style="margin-top:3px;font-family:'Courier New',monospace;font-size:17px;font-weight:800;color:#0c3c4b;">${escapeHtml(request.referenceCode)}</div>
                  </td>
                  <td style="padding:14px 20px;">
                    <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;">Submitted On</div>
                    <div style="margin-top:3px;font-size:13px;font-weight:700;color:#0f172a;">${escapeHtml(submittedAt)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 10px 32px;">
              <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#00a88f;margin-bottom:12px;">What Happens Next</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="33%" valign="top" style="padding-right:8px;">
                    <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
                      <div style="font-size:11px;font-weight:800;color:#0c3c4b;">01 &middot; Team Review</div>
                      <div style="margin-top:4px;font-size:12px;color:#475569;line-height:1.45;">A specialist reviews your scope, measurements, and access notes.</div>
                    </div>
                  </td>
                  <td width="33%" valign="top" style="padding:0 4px;">
                    <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
                      <div style="font-size:11px;font-weight:800;color:#0c3c4b;">02 &middot; Clear Estimate</div>
                      <div style="margin-top:4px;font-size:12px;color:#475569;line-height:1.45;">You receive an itemised estimate before any work or payment begins.</div>
                    </div>
                  </td>
                  <td width="33%" valign="top" style="padding-left:8px;">
                    <div style="padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0;">
                      <div style="font-size:11px;font-weight:800;color:#0c3c4b;">03 &middot; Confirm Visit</div>
                      <div style="margin-top:4px;font-size:12px;color:#475569;line-height:1.45;">Approve your estimate and pick a preferred date &amp; time slot.</div>
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px 12px 32px;">
              <div style="font-size:14px;font-weight:800;color:#0f172a;margin-bottom:10px;">Summary of Your Request</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;border-collapse:separate;">
                ${rowsHtml}
                ${
                  request.location
                    ? `<tr>
                        <td style="padding:12px 16px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.03em;">Location</td>
                        <td style="padding:12px 16px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;">${escapeHtml(request.location)}</td>
                      </tr>`
                    : ""
                }
                ${
                  request.summary
                    ? `<tr>
                        <td style="padding:12px 16px;background:#ffffff;font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:0.03em;">Additional Notes</td>
                        <td style="padding:12px 16px;background:#ffffff;font-size:14px;color:#0f172a;white-space:pre-line;">${escapeHtml(request.summary)}</td>
                      </tr>`
                    : ""
                }
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:22px 32px 30px 32px;">
              <a href="${escapeHtml(statusHref)}" style="display:inline-block;padding:14px 30px;border-radius:12px;background:${ctaBg};color:#ffffff;font-size:14px;font-weight:800;text-decoration:none;">
                Track Request Status &rarr;
              </a>
              <p style="margin:14px 0 0 0;font-size:12px;color:#64748b;line-height:1.5;">
                Keep your reference code <strong>${escapeHtml(request.referenceCode)}</strong> handy for updates or follow-ups.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#0f172a;padding:22px 32px;color:#94a3b8;font-size:12px;line-height:1.6;">
              <div style="font-weight:700;color:#ffffff;margin-bottom:4px;">Perry Matilda</div>
              <div>This is an automated confirmation of your service request. Reply if you need to add photos or update your timing.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Thank you, ${firstName}!`,
    `Your ${service.title} request has been received by Perry Matilda.`,
    "",
    buildTextSummary(service, request),
    "",
    `Track your request: ${statusHref}`,
  ].join("\n");

  return { subject, html, text };
}

export function renderCompanyNotificationEmail(
  service: ServiceDefinitionRecord,
  request: ServiceRequestRecord
): { subject: string; html: string; text: string } {
  const baseUrl = getAppBaseUrl();
  const adminHref = safeHttpUrl(baseUrl ? `${baseUrl}/AdminServiceCentre` : `/AdminServiceCentre`);
  const rowsHtml = buildFieldRowsHtml(service, request.formData || {});
  const submittedAt = new Date(request.updatedAt || request.createdAt || Date.now()).toLocaleString(
    "en-GB",
    { dateStyle: "medium", timeStyle: "short" }
  );
  const subject = `[New Service Request] ${service.title} — ${request.referenceCode} (${request.contactName || "Customer"})`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#e2e8f0;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#e2e8f0;padding:30px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #cbd5e1;box-shadow:0 16px 36px rgba(15,23,42,0.12);">
          <tr>
            <td style="background:linear-gradient(135deg,#0f172a 0%,#0c3c4b 100%);padding:26px 30px;color:#ffffff;">
              <span style="display:inline-block;padding:4px 10px;border-radius:6px;background:#f97316;color:#ffffff;font-size:10px;font-weight:800;letter-spacing:0.09em;text-transform:uppercase;">
                ACTION REQUIRED &middot; NEW LEAD
              </span>
              <h1 style="margin:12px 0 4px 0;font-size:22px;font-weight:800;color:#ffffff;">${escapeHtml(service.title)}</h1>
              <p style="margin:0;font-size:13px;color:#cbd5e1;">
                Reference <strong style="color:#ffffff;font-family:'Courier New',monospace;">${escapeHtml(request.referenceCode)}</strong> &middot; ${escapeHtml(submittedAt)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 30px 8px 30px;">
              <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#0e4b5d;margin-bottom:10px;">Requester Contact Details</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;width:50%;">
                    <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">Full Name</div>
                    <div style="margin-top:2px;font-size:14px;font-weight:700;color:#0f172a;">${escapeHtml(request.contactName || "—")}</div>
                  </td>
                  <td style="padding:12px 16px;border-bottom:1px solid #e2e8f0;width:50%;">
                    <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">Email</div>
                    <div style="margin-top:2px;font-size:14px;font-weight:700;">
                      <a href="mailto:${escapeHtml(request.contactEmail)}" style="color:#0e4b5d;text-decoration:none;">${escapeHtml(request.contactEmail || "—")}</a>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;">
                    <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">Phone</div>
                    <div style="margin-top:2px;font-size:14px;font-weight:600;color:#0f172a;">${escapeHtml(request.contactPhone || "Not provided")}</div>
                  </td>
                  <td style="padding:12px 16px;">
                    <div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;">Location / Site</div>
                    <div style="margin-top:2px;font-size:14px;font-weight:600;color:#0f172a;">${escapeHtml(request.location || "Not provided")}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 30px 10px 30px;">
              <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;color:#0e4b5d;margin-bottom:10px;">Submitted Service Specifications</div>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;border-collapse:separate;">
                ${rowsHtml}
                ${
                  request.summary
                    ? `<tr>
                        <td style="padding:12px 16px;background:#fff7ed;font-size:12px;font-weight:700;color:#9a3412;text-transform:uppercase;letter-spacing:0.03em;">Customer Notes</td>
                        <td style="padding:12px 16px;background:#fff7ed;font-size:14px;color:#0f172a;white-space:pre-line;">${escapeHtml(request.summary)}</td>
                      </tr>`
                    : ""
                }
              </table>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:22px 30px 28px 30px;">
              <a href="${escapeHtml(adminHref)}" style="display:inline-block;padding:13px 26px;border-radius:10px;background:#0e4b5d;color:#ffffff;font-size:14px;font-weight:800;text-decoration:none;">
                Open in Admin Service Centre &rarr;
              </a>
              <p style="margin:12px 0 0 0;font-size:12px;color:#64748b;">
                Reply directly to this email or contact the requester above to coordinate photos or visit slots.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 30px;font-size:11px;color:#64748b;">
              Perry Matilda Internal Service Operations Alert &middot; Sent via configured SMTP relay.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `NEW SERVICE REQUEST — ${service.title}`,
    "",
    buildTextSummary(service, request),
    "",
    `Open in Admin Service Centre: ${adminHref}`,
  ].join("\n");

  return { subject, html, text };
}

export function buildSamplePreviewRequest(service: ServiceDefinitionRecord): ServiceRequestRecord {
  const sampleFormData: Record<string, unknown> = {};
  for (const field of service.fields || []) {
    if (field.type === "select" && field.options && field.options.length > 0) {
      sampleFormData[field.name] = field.options[0].value;
    } else if (field.type === "number") {
      sampleFormData[field.name] = field.min !== undefined ? Math.max(field.min, 2) : 2;
    } else if (field.type === "date") {
      sampleFormData[field.name] = "2027-01-18";
    } else if (field.type === "textarea") {
      sampleFormData[field.name] = "Looking for guidance on room clearance, finishes, and preferred timing before ordering.";
    } else {
      sampleFormData[field.name] = field.placeholder?.replace(/^e\.g\.\s*/i, "") || "Sample value";
    }
  }
  return {
    id: 0,
    referenceCode: "SR-261230-DEMO01",
    userId: null,
    companyId: null,
    serviceId: service.id,
    serviceSlug: service.slug,
    serviceTitle: service.title,
    serviceCategory: service.category,
    contactName: "Amaya Perera",
    contactEmail: "amaya.perera@example.com",
    contactPhone: "+94 77 555 0142",
    location: "42 Horton Place, Colombo 07",
    summary: "I have two room photos ready to share via your private link.",
    formData: sampleFormData,
    currentStep: 3,
    totalSteps: 3,
    status: "SUBMITTED",
    paymentReceiptStatus: "NOT_REQUIRED",
    bookingConfirmationStatus: "NOT_BOOKED",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function sendServiceRequestSubmissionEmails(
  service: ServiceDefinitionRecord,
  request: ServiceRequestRecord
): Promise<ServiceSubmissionEmailResult> {
  const cfg = getSmtpConfig();
  if (!cfg.configured) {
    return {
      requesterStatus: "SMTP_NOT_CONFIGURED",
      companyStatus: "SMTP_NOT_CONFIGURED",
      note: "Your request was saved. Email notifications will send automatically once SMTP is configured on the server.",
    };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
  });

  const requesterEmail = renderRequesterConfirmationEmail(service, request);
  const companyEmail = renderCompanyNotificationEmail(service, request);

  let requesterStatus: EmailDispatchOutcome = "FAILED";
  let companyStatus: EmailDispatchOutcome = cfg.companyTo ? "FAILED" : "SMTP_NOT_CONFIGURED";
  let requesterMessageId: string | undefined;
  let companyMessageId: string | undefined;

  if (request.contactEmail && request.contactEmail.includes("@")) {
    try {
      const info = await transporter.sendMail({
        from: cfg.from,
        to: request.contactEmail.trim(),
        replyTo: cfg.companyTo || undefined,
        subject: requesterEmail.subject,
        html: requesterEmail.html,
        text: requesterEmail.text,
      });
      requesterStatus = "SENT";
      requesterMessageId = info.messageId;
    } catch (err) {
      console.error("[ServiceEmail] Requester confirmation send failed:", err);
      requesterStatus = "FAILED";
    }
  }

  if (cfg.companyTo) {
    try {
      const info = await transporter.sendMail({
        from: cfg.from,
        to: cfg.companyTo,
        replyTo: request.contactEmail?.includes("@") ? request.contactEmail.trim() : undefined,
        subject: companyEmail.subject,
        html: companyEmail.html,
        text: companyEmail.text,
      });
      companyStatus = "SENT";
      companyMessageId = info.messageId;
    } catch (err) {
      console.error("[ServiceEmail] Company notification send failed:", err);
      companyStatus = "FAILED";
    }
  }

  const bothSent = requesterStatus === "SENT" && companyStatus === "SENT";
  return {
    requesterStatus,
    companyStatus,
    requesterMessageId,
    companyMessageId,
    note: bothSent
      ? "Confirmation emails sent to you and our service team."
      : requesterStatus === "SENT"
      ? "Confirmation email sent to you. Company notification could not be delivered right now."
      : "Your request was saved safely. Email delivery could not complete right now.",
  };
}
