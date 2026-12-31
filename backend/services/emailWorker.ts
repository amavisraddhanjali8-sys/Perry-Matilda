import nodemailer from "nodemailer";
import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { db, isMemoryFallbackActive, markDatabaseOffline } from "../db/index.ts";
import { emailDeliveryLogs, emailQueue, emailSuppressionList } from "../db/schema.ts";
import {
  computeRetryDelayMs,
  LIFECYCLE_EMAIL_EVENTS,
  LIFECYCLE_EMAIL_TEMPLATES,
  renderLifecycleEmail,
  type LifecycleEmailEvent,
  type LifecycleEmailPayload,
} from "../../shared/serviceEmailTemplates.ts";

export interface DurableEmailJob {
  id: string;
  queueKey: string;
  eventKey: LifecycleEmailEvent;
  toEmail: string;
  toName: string;
  subject: string;
  html: string;
  text: string;
  status: "QUEUED" | "SENDING" | "SENT" | "RETRYING" | "FAILED" | "SUPPRESSED" | "SMTP_NOT_CONFIGURED";
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string;
  lastError?: string;
  messageId?: string;
  referenceCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DurableEmailLog {
  id: string;
  queueId: string;
  eventKey: string;
  toEmail: string;
  subject: string;
  status: string;
  providerMessageId?: string;
  error?: string;
  createdAt: string;
}

interface WorkerMemState {
  jobs: DurableEmailJob[];
  logs: DurableEmailLog[];
  timerStarted: boolean;
}

declare global {
  var _perryEmailWorkerMem: WorkerMemState | undefined;
}

function getMem(): WorkerMemState {
  if (!global._perryEmailWorkerMem) {
    global._perryEmailWorkerMem = { jobs: [], logs: [], timerStarted: false };
  }
  return global._perryEmailWorkerMem;
}

function getSmtpSettingsFromEnv() {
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
  const replyTo = (process.env.SMTP_REPLY_TO || "").trim();
  const companyTo = (
    process.env.COMPANY_NOTIFICATION_EMAIL ||
    process.env.SERVICE_CENTRE_EMAIL ||
    process.env.CONTACT_RECEIVER_EMAIL ||
    process.env.CONTACT_EMAIL ||
    user ||
    ""
  ).trim();

  const configured = Boolean(host && user && pass && from);
  return { configured, host, port, secure, user, pass, from, replyTo, companyTo };
}

function createTransporter() {
  const cfg = getSmtpSettingsFromEnv();
  if (!cfg.configured) return null;
  return {
    cfg,
    transporter: nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
    }),
  };
}

async function isEmailSuppressed(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return true;
  if (!isMemoryFallbackActive()) {
    try {
      const [row] = await db
        .select()
        .from(emailSuppressionList)
        .where(eq(emailSuppressionList.email, normalized))
        .limit(1);
      return Boolean(row);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
  return false;
}

async function appendDeliveryLog(entry: DurableEmailLog): Promise<void> {
  getMem().logs.unshift(entry);
  if (getMem().logs.length > 300) getMem().logs.length = 300;
  if (!isMemoryFallbackActive()) {
    try {
      await db.insert(emailDeliveryLogs).values({
        logId: entry.id,
        queueId: entry.queueId,
        templateId: entry.eventKey,
        recipientEmail: entry.toEmail,
        subject: entry.subject,
        triggerEvent: entry.eventKey,
        deliveryStatus: entry.status === "SENT" ? "DELIVERED" : entry.status,
        providerMessageId: entry.providerMessageId || null,
        errorDetail: entry.error || null,
      } as never);
    } catch (err) {
      markDatabaseOffline(err);
    }
  }
}

export async function enqueueLifecycleEmail(input: {
  eventKey: LifecycleEmailEvent;
  toEmail: string;
  toName?: string;
  payload: LifecycleEmailPayload;
  queueKey?: string;
  maxAttempts?: number;
}): Promise<DurableEmailJob | null> {
  const cleanEmail = (input.toEmail || "").trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return null;

  const idempotencyKey =
    input.queueKey ||
    `${input.eventKey}:${input.payload.referenceCode}:${cleanEmail}`.toLowerCase();

  const mem = getMem();
  const existing = mem.jobs.find((j) => j.queueKey === idempotencyKey);
  if (existing) return existing;

  const rendered = renderLifecycleEmail(input.eventKey, input.payload);
  const nowIso = new Date().toISOString();
  const job: DurableEmailJob = {
    id: `ejob_${randomUUID().slice(0, 12)}`,
    queueKey: idempotencyKey,
    eventKey: input.eventKey,
    toEmail: cleanEmail,
    toName: (input.toName || "").trim(),
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
    status: "QUEUED",
    attempts: 0,
    maxAttempts: input.maxAttempts ?? 5,
    nextAttemptAt: nowIso,
    referenceCode: input.payload.referenceCode,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  mem.jobs.unshift(job);
  if (mem.jobs.length > 500) mem.jobs.length = 500;

  if (!isMemoryFallbackActive()) {
    try {
      await db
        .insert(emailQueue)
        .values({
          queueKey: job.queueKey,
          templateId: job.eventKey,
          recipientEmail: job.toEmail,
          recipientName: job.toName,
          subject: job.subject,
          renderedHtml: job.html,
          renderedText: job.text,
          status: job.status,
          attempts: 0,
          maxAttempts: job.maxAttempts,
          triggerEvent: job.eventKey,
          scheduledFor: new Date(),
        } as never)
        .onConflictDoNothing();
    } catch (err) {
      markDatabaseOffline(err);
    }
  }

  return job;
}

export async function processEmailQueue(limit = 10): Promise<{
  processed: number;
  sent: number;
  retrying: number;
  failed: number;
  suppressed: number;
  smtpNotConfigured: number;
}> {
  const stats = {
    processed: 0,
    sent: 0,
    retrying: 0,
    failed: 0,
    suppressed: 0,
    smtpNotConfigured: 0,
  };
  const nowMs = Date.now();
  const ready = getMem()
    .jobs.filter(
      (j) =>
        (j.status === "QUEUED" || j.status === "RETRYING") &&
        new Date(j.nextAttemptAt).getTime() <= nowMs
    )
    .slice(0, limit);

  const client = createTransporter();

  for (const job of ready) {
    stats.processed += 1;
    job.updatedAt = new Date().toISOString();

    if (await isEmailSuppressed(job.toEmail)) {
      job.status = "SUPPRESSED";
      stats.suppressed += 1;
      await appendDeliveryLog({
        id: `elog_${randomUUID().slice(0, 10)}`,
        queueId: job.id,
        eventKey: job.eventKey,
        toEmail: job.toEmail,
        subject: job.subject,
        status: "SUPPRESSED",
        createdAt: job.updatedAt,
      });
      continue;
    }

    if (!client) {
      job.status = "SMTP_NOT_CONFIGURED";
      job.lastError = "SMTP environment variables are not configured.";
      stats.smtpNotConfigured += 1;
      await appendDeliveryLog({
        id: `elog_${randomUUID().slice(0, 10)}`,
        queueId: job.id,
        eventKey: job.eventKey,
        toEmail: job.toEmail,
        subject: job.subject,
        status: "SMTP_NOT_CONFIGURED",
        error: job.lastError,
        createdAt: job.updatedAt,
      });
      continue;
    }

    job.status = "SENDING";
    job.attempts += 1;
    try {
      const info = await client.transporter.sendMail({
        from: client.cfg.from,
        to: job.toEmail,
        replyTo: client.cfg.replyTo || undefined,
        subject: job.subject,
        html: job.html,
        text: job.text,
      });
      job.status = "SENT";
      job.messageId = info.messageId;
      job.lastError = undefined;
      stats.sent += 1;
      await appendDeliveryLog({
        id: `elog_${randomUUID().slice(0, 10)}`,
        queueId: job.id,
        eventKey: job.eventKey,
        toEmail: job.toEmail,
        subject: job.subject,
        status: "SENT",
        providerMessageId: info.messageId,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "SMTP delivery error.";
      job.lastError = msg.slice(0, 240);
      if (job.attempts >= job.maxAttempts) {
        job.status = "FAILED";
        stats.failed += 1;
      } else {
        job.status = "RETRYING";
        job.nextAttemptAt = new Date(Date.now() + computeRetryDelayMs(job.attempts)).toISOString();
        stats.retrying += 1;
      }
      await appendDeliveryLog({
        id: `elog_${randomUUID().slice(0, 10)}`,
        queueId: job.id,
        eventKey: job.eventKey,
        toEmail: job.toEmail,
        subject: job.subject,
        status: job.status,
        error: job.lastError,
        createdAt: new Date().toISOString(),
      });
    }
  }

  return stats;
}

export async function retryEmailJob(jobId: string): Promise<DurableEmailJob | null> {
  const job = getMem().jobs.find((j) => j.id === jobId);
  if (!job) return null;
  job.status = "QUEUED";
  job.nextAttemptAt = new Date().toISOString();
  job.updatedAt = job.nextAttemptAt;
  if (job.attempts >= job.maxAttempts) job.attempts = Math.max(0, job.maxAttempts - 1);
  await processEmailQueue(5);
  return job;
}

export async function verifySmtpConnection(): Promise<{
  ok: boolean;
  configured: boolean;
  message: string;
}> {
  const client = createTransporter();
  if (!client) {
    return {
      ok: false,
      configured: false,
      message: "Set SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS on the server first.",
    };
  }
  try {
    await client.transporter.verify();
    return { ok: true, configured: true, message: "SMTP connection verified." };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      message: err instanceof Error ? err.message.slice(0, 180) : "SMTP verification failed.",
    };
  }
}

export async function sendSmtpTestEmail(toEmail: string): Promise<{
  ok: boolean;
  message: string;
  messageId?: string;
}> {
  const clean = (toEmail || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    return { ok: false, message: "Enter a valid recipient email." };
  }
  const client = createTransporter();
  if (!client) {
    return { ok: false, message: "SMTP environment variables are not configured." };
  }
  const rendered = renderLifecycleEmail("CUSTOMER_ACKNOWLEDGEMENT", {
    referenceCode: "TEST-CHECK",
    serviceTitle: "SMTP Verification",
    note: "This test confirms Perry Matilda SMTP delivery is active.",
    statusLabel: "SMTP OK",
  });
  try {
    const info = await client.transporter.sendMail({
      from: client.cfg.from,
      to: clean,
      subject: `[Test] ${rendered.subject}`,
      html: rendered.html,
      text: rendered.text,
    });
    return { ok: true, message: "Test email sent.", messageId: info.messageId };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message.slice(0, 180) : "Test email failed.",
    };
  }
}

export async function listEmailQueueSnapshot() {
  const mem = getMem();
  let dbLogsCount = 0;
  if (!isMemoryFallbackActive()) {
    try {
      const rows = await db
        .select({ id: emailDeliveryLogs.id })
        .from(emailDeliveryLogs)
        .orderBy(desc(emailDeliveryLogs.id))
        .limit(100);
      dbLogsCount = rows.length;
    } catch {
      // ignore if DB unavailable
    }
  }
  return {
    smtpConfigured: getSmtpSettingsFromEnv().configured,
    totalQueued: mem.jobs.filter((j) => j.status === "QUEUED" || j.status === "RETRYING").length,
    totalSent: mem.jobs.filter((j) => j.status === "SENT").length,
    totalFailed: mem.jobs.filter((j) => j.status === "FAILED").length,
    dbLogsCount,
    jobs: mem.jobs.slice(0, 50).map((j) => ({
      id: j.id,
      eventKey: j.eventKey,
      toEmail: j.toEmail,
      subject: j.subject,
      status: j.status,
      attempts: j.attempts,
      maxAttempts: j.maxAttempts,
      nextAttemptAt: j.nextAttemptAt,
      lastError: j.lastError,
      referenceCode: j.referenceCode,
      createdAt: j.createdAt,
    })),
    logs: mem.logs.slice(0, 50),
    templates: LIFECYCLE_EMAIL_EVENTS.map((k) => LIFECYCLE_EMAIL_TEMPLATES[k]),
  };
}

export function startEmailQueueWorker(): void {
  const mem = getMem();
  if (mem.timerStarted) return;
  mem.timerStarted = true;
  const interval = setInterval(() => {
    void processEmailQueue(10);
  }, 60_000);
  if (typeof interval.unref === "function") interval.unref();
}
