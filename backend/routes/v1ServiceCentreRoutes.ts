import express, { type Request, type Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import multer from "multer";
import {
  optionalAuth,
  requireAdminOrStaff,
  requireAuth,
  type AuthRequest,
} from "../middleware/auth.ts";
import {
  acceptEstimateVersionRecord,
  assignWorkOrderStaffRecord,
  cancelCentreBookingRecord,
  createAppointmentSlotRecord,
  createCentreBookingRecord,
  createDeliveryEventRecord,
  createEstimateVersionRecord,
  createPaymentIntentRecord,
  createPrivateUploadMetadataRecord,
  createServiceClaimRecord,
  createServiceRequestRecord,
  deletePrivateUploadRecord,
  getCentreBookingByIdOrRef,
  getEstimateVersionById,
  getIdempotencyRecord,
  getPaymentByIdOrRef,
  getPrivateStorageStatus,
  getPrivateUploadByRef,
  getServiceDefinitionById,
  getServiceDefinitionBySlug,
  getServiceRequestDetailById,
  getServiceRequestInternalByIdOrRef,
  listAllServicePaymentsAdmin,
  listAllServiceRequestsAdmin,
  listAppointmentSlots,
  listDeliveryEventsForRequest,
  listRequestsForAccount,
  listServiceAuditEvents,
  listServiceCardConfigsMap,
  listServiceClaimsAdmin,
  listServiceDefinitions,
  recordServiceAuditEvent,
  rescheduleCentreBookingRecord,
  resetServiceCardConfig,
  resolveUserCompanyIds,
  saveIdempotencyRecord,
  updateAppointmentSlotRecord,
  updateContactsConsentRecord,
  updateServiceClaimAdmin,
  updateServiceRequestRecord,
  updateWorkOrderRecord,
  upsertServiceCardConfig,
  verifyPaymentReceiptAdmin,
  verifyResumeToken,
} from "../db/serviceCentreRepositories.ts";
import {
  updateServiceCardConfigSchema,
  getDefaultCardConfig,
} from "../../shared/serviceCardConfig.ts";
import { SERVICE_DIVISIONS, SERVICE_DIVISION_CODES } from "../../shared/formEngine/types.ts";
import {
  convertLegacyServiceToFormDefinition,
} from "../../shared/formEngine/definitions.ts";
import { validateFormAnswers } from "../../shared/formEngine/evaluator.ts";
import {
  postRequestMessageSchema,
  saveFormDraftSchema,
} from "../../shared/formEngine/builderSchema.ts";
import {
  createRequestMessageRecord,
  getAdminFormDetail,
  listAdminFormSummaries,
  listMessageInboxThreads,
  listRequestMessagesRecord,
  publishFormVersionRecord,
  resolveLivePublishedForm,
  restoreFormVersionToDraft,
  saveFormDraftRecord,
} from "../db/formAndMessageRepositories.ts";
import {
  buildSamplePreviewRequest,
  getServiceEmailSmtpStatus,
  renderCompanyNotificationEmail,
  renderRequesterConfirmationEmail,
  sendServiceRequestSubmissionEmails,
} from "../services/serviceRequestEmails.ts";
import {
  deletePrivateFile,
  isInlineSafeImageMime,
  MAX_PRIVATE_UPLOAD_BYTES,
  readPrivateBuffer,
  savePrivateBuffer,
} from "../services/privateStorage.ts";
import {
  enqueueLifecycleEmail,
  listEmailQueueSnapshot,
  processEmailQueue,
  retryEmailJob,
  sendSmtpTestEmail,
  startEmailQueueWorker,
  verifySmtpConnection,
} from "../services/emailWorker.ts";
import {
  LIFECYCLE_EMAIL_EVENTS,
  LIFECYCLE_EMAIL_TEMPLATES,
  renderLifecycleEmail,
} from "../../shared/serviceEmailTemplates.ts";
import {
  addCorporateMember,
  enrollCorporateAccount,
  listCorporateAccounts,
  listCorporateMembers,
} from "../db/corporateOpsRepositories.ts";
import {
  getOrCreateNotificationPreference,
  updateNotificationPreference,
} from "../db/lifecycleCrmRepositories.ts";
import { isOperatorRole } from "../../shared/roleHelpers.ts";
import type { CorporateMemberRole, CorporateSector } from "../../shared/corporateOpsHelpers.ts";
import {
  adminAddCompanyMemberSchema,
  adminCreateCompanySchema,
  adminUpdateClaimSchema,
  adminUpdateRequestStatusSchema,
  adminVerifyPaymentReceiptSchema,
  assignWorkOrderSchema,
  cancelBookingSchema,
  createAppointmentSlotSchema,
  createBookingSchema,
  createClaimSchema,
  createDeliveryEventSchema,
  createEstimateSchema,
  createPaymentIntentSchema,
  createServiceRequestSchema,
  isValidServiceSubmission,
  rescheduleBookingSchema,
  updateAppointmentSlotSchema,
  updateContactsConsentSchema,
  updateNotificationPrefsSchema,
  updateServiceRequestSchema,
  updateWorkOrderSchema,
  type ServiceApiResponse,
} from "../../shared/serviceCentreHelpers.ts";

export const v1ServiceCentreRouter = express.Router();

function getRequestId(req: Request, res: Response): string {
  const existing = res.getHeader("X-Request-Id");
  if (typeof existing === "string" && existing.trim()) return existing;
  const incoming = req.headers["x-request-id"];
  const rid =
    typeof incoming === "string" && /^[a-zA-Z0-9._-]{4,80}$/.test(incoming.trim())
      ? incoming.trim()
      : `req_${randomBytes(6).toString("hex")}`;
  res.setHeader("X-Request-Id", rid);
  return rid;
}

function sendApi<T>(
  req: Request,
  res: Response,
  statusCode: number,
  data: T | null,
  error: string | null = null
) {
  const requestId = getRequestId(req, res);
  const body: ServiceApiResponse<T> = { data, error, requestId };
  return res.status(statusCode).json(body);
}

function extractResumeToken(req: Request): string | undefined {
  const hdr = req.headers["x-resume-token"];
  if (typeof hdr === "string" && hdr.trim()) return hdr.trim();
  const q = req.query.resumeToken;
  if (typeof q === "string" && q.trim()) return q.trim();
  return undefined;
}

function extractIdempotencyKey(req: Request): string | null {
  const hdr = req.headers["idempotency-key"];
  if (typeof hdr !== "string") return null;
  const trimmed = hdr.trim();
  if (!trimmed || !/^[a-zA-Z0-9._:-]{6,120}$/.test(trimmed)) return null;
  return trimmed;
}

async function canAccessRequest(
  req: AuthRequest,
  requestRecord: { userId: number | null; companyId: number | null; resumeTokenHash: string }
): Promise<boolean> {
  if (req.user && isOperatorRole(req.user.role)) return true;
  if (req.user?.userId && requestRecord.userId && req.user.userId === requestRecord.userId) {
    return true;
  }
  if (req.user && requestRecord.companyId !== null) {
    const companyIds = await resolveUserCompanyIds(req.user.userId, req.user.email);
    if (companyIds.includes(requestRecord.companyId)) return true;
  }
  const resumeToken = extractResumeToken(req);
  if (resumeToken && verifyResumeToken(resumeToken, requestRecord.resumeTokenHash)) {
    return true;
  }
  return false;
}

function firstZodError(issues: Array<{ message: string; path: PropertyKey[] }>): string {
  const first = issues[0];
  if (!first) return "Please check the entered information and try again.";
  return first.message;
}

// ============================================================================
// 1. PUBLIC SERVICE CATALOG (GET /api/v1/services)
// ============================================================================
v1ServiceCentreRouter.get("/divisions", (req: Request, res: Response) => {
  return sendApi(
    req,
    res,
    200,
    SERVICE_DIVISION_CODES.map((code) => SERVICE_DIVISIONS[code])
  );
});

v1ServiceCentreRouter.get("/services", async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const division =
      typeof req.query.division === "string" ? req.query.division.trim().toUpperCase() : "";
    let services = await listServiceDefinitions({ q, category });
    if (division && division !== "ALL") {
      services = services.filter((svc) => (svc.divisionCode || "").toUpperCase() === division);
    }
    return sendApi(req, res, 200, services);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load services right now. Please try again.");
  }
});

v1ServiceCentreRouter.get("/services/:slug/form", async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const service = await getServiceDefinitionBySlug(slug);
    if (!service) {
      return sendApi(req, res, 404, null, "Service form not found.");
    }
    const form =
      (await resolveLivePublishedForm(slug, service)) ||
      convertLegacyServiceToFormDefinition(service);
    return sendApi(req, res, 200, { service, form });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load form configuration.");
  }
});

// ============================================================================
// 2. SERVICE REQUESTS (POST /requests, GET /requests/:id, PATCH /requests/:id)
// ============================================================================
v1ServiceCentreRouter.post("/requests", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createServiceRequestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }

  // Authoritative server-side validation for live published dynamic forms on submit
  if (parsed.data.status === "SUBMITTED") {
    const dynamicDef = await resolveLivePublishedForm(parsed.data.serviceSlug);
    if (dynamicDef && req.body?.dynamicFormValidated === true) {
      const formAnswers = {
        ...(parsed.data.formData || {}),
        contactName: parsed.data.contactName,
        contactEmail: parsed.data.contactEmail,
        contactPhone: parsed.data.contactPhone,
        siteAddress: parsed.data.location,
        consent: req.body?.consent ?? true,
      };
      const errors = validateFormAnswers(dynamicDef, formAnswers);
      const firstErr = Object.entries(errors)[0];
      if (firstErr) {
        return sendApi(req, res, 400, null, `${firstErr[0]}: ${firstErr[1]}`);
      }
    }
  }

  try {
    const service = await getServiceDefinitionBySlug(parsed.data.serviceSlug);
    if (!service || !service.isActive) {
      return sendApi(req, res, 404, null, "Selected service was not found.");
    }

    // Enforce company boundary server-side when linking request to a company
    const resolvedCompanyId: number | null = parsed.data.companyId ?? null;
    if (resolvedCompanyId !== null) {
      if (!req.user) {
        return sendApi(req, res, 401, null, "Sign in to link this request to a company account.");
      }
      if (!isOperatorRole(req.user.role)) {
        const memberCompanyIds = await resolveUserCompanyIds(req.user.userId, req.user.email);
        if (!memberCompanyIds.includes(resolvedCompanyId)) {
          return sendApi(req, res, 403, null, "You do not have access to the selected company account.");
        }
      }
    }

    const contactName = parsed.data.contactName || req.user?.name || "";
    const contactEmail = parsed.data.contactEmail || req.user?.email || "";

    if (parsed.data.status === "SUBMITTED") {
      const check = isValidServiceSubmission(service, {
        contactName,
        contactEmail,
        location: parsed.data.location,
        formData: parsed.data.formData,
      });
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0] || "Please complete all required fields.";
        return sendApi(req, res, 400, null, firstErr);
      }
    }

    const created = await createServiceRequestRecord({
      userId: req.user?.userId ?? null,
      companyId: resolvedCompanyId,
      service,
      contactName,
      contactEmail,
      contactPhone: parsed.data.contactPhone || "",
      location: parsed.data.location || "",
      summary: parsed.data.summary || "",
      formData: parsed.data.formData || {},
      currentStep: parsed.data.currentStep,
      status: parsed.data.status,
      actorEmail: req.user?.email || contactEmail,
      actorRole: req.user?.role || "guest",
    });

    let emailNotification = null;
    if (parsed.data.status === "SUBMITTED") {
      // Queue durable lifecycle emails first (outbox pattern — request is already saved)
      const companyRecipient = (
        process.env.COMPANY_NOTIFICATION_EMAIL ||
        process.env.SERVICE_CENTRE_EMAIL ||
        process.env.CONTACT_RECEIVER_EMAIL ||
        process.env.CONTACT_EMAIL ||
        process.env.SMTP_USER ||
        ""
      ).trim();
      await enqueueLifecycleEmail({
        eventKey: "CUSTOMER_ACKNOWLEDGEMENT",
        toEmail: created.contactEmail,
        toName: created.contactName,
        payload: {
          referenceCode: created.referenceCode,
          serviceTitle: service.title,
          recipientName: created.contactName,
          statusLabel: created.status,
          actionUrl: `/services/status/${encodeURIComponent(created.referenceCode)}`,
        },
      }).catch(() => null);
      if (companyRecipient) {
        await enqueueLifecycleEmail({
          eventKey: "ADMIN_NOTIFICATION",
          toEmail: companyRecipient,
          payload: {
            referenceCode: created.referenceCode,
            serviceTitle: service.title,
            statusLabel: created.status,
            actionUrl: `/AdminServiceCentre`,
          },
        }).catch(() => null);
      }
      emailNotification = await sendServiceRequestSubmissionEmails(service, created).catch(
        (err) => {
          console.error("[ServiceCentre] Email dispatch error on create:", err);
          return {
            requesterStatus: "FAILED" as const,
            companyStatus: "FAILED" as const,
            note: "Request saved safely. Email delivery queued for retry.",
          };
        }
      );
    }

    return sendApi(req, res, 201, {
      ...created,
      ...(emailNotification ? { emailNotification } : {}),
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to save your service request right now.");
  }
});

v1ServiceCentreRouter.get("/requests/:id", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
    if (!internal) {
      return sendApi(req, res, 404, null, "Service request not found.");
    }
    const allowed = await canAccessRequest(req, internal);
    if (!allowed) {
      return sendApi(
        req,
        res,
        req.user ? 403 : 401,
        null,
        req.user
          ? "You do not have permission to view this request."
          : "Please sign in or enter your resume code to view this request."
      );
    }

    const detail = await getServiceRequestDetailById(internal.id);
    return sendApi(req, res, 200, detail);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load request status right now.");
  }
});

v1ServiceCentreRouter.patch("/requests/:id", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = updateServiceRequestSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }

  try {
    const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
    if (!internal) {
      return sendApi(req, res, 404, null, "Service request not found.");
    }
    const allowed = await canAccessRequest(req, internal);
    if (!allowed) {
      return sendApi(
        req,
        res,
        req.user ? 403 : 401,
        null,
        req.user
          ? "You do not have permission to update this request."
          : "Please sign in or provide your resume code to update this draft."
      );
    }

    const service =
      (await getServiceDefinitionById(internal.serviceId)) ||
      (await getServiceDefinitionBySlug(internal.serviceSlug));
    const mergedFormData = {
      ...internal.formData,
      ...(parsed.data.formData || {}),
    };
    const nextContactName = parsed.data.contactName ?? internal.contactName;
    const nextContactEmail = parsed.data.contactEmail ?? internal.contactEmail;
    const nextLocation = parsed.data.location ?? internal.location;

    if (parsed.data.status === "SUBMITTED" && service) {
      const check = isValidServiceSubmission(service, {
        contactName: nextContactName,
        contactEmail: nextContactEmail,
        location: nextLocation,
        formData: mergedFormData,
      });
      if (!check.valid) {
        const firstErr = Object.values(check.errors)[0] || "Please complete all required fields.";
        return sendApi(req, res, 400, null, firstErr);
      }
    }

    const nextPaymentReceiptStatus =
      parsed.data.status === "SUBMITTED" &&
      internal.status === "DRAFT" &&
      service &&
      !service.requiresEstimate &&
      internal.paymentReceiptStatus === "NOT_REQUIRED"
        ? "UNPAID"
        : internal.paymentReceiptStatus;

    const updated = await updateServiceRequestRecord(
      internal.id,
      {
        status: parsed.data.status ?? internal.status,
        paymentReceiptStatus: nextPaymentReceiptStatus,
        currentStep: parsed.data.currentStep ?? internal.currentStep,
        contactName: nextContactName,
        contactEmail: nextContactEmail,
        contactPhone: parsed.data.contactPhone ?? internal.contactPhone,
        location: nextLocation,
        summary: parsed.data.summary ?? internal.summary,
        formData: mergedFormData,
      },
      {
        userId: req.user?.userId ?? null,
        email: req.user?.email || nextContactEmail,
        role: req.user?.role || "guest",
        auditAction:
          parsed.data.status === "SUBMITTED" && internal.status === "DRAFT"
            ? "REQUEST_SUBMITTED"
            : parsed.data.status === "CANCELLED"
            ? "REQUEST_CANCELLED"
            : "REQUEST_UPDATED",
        auditSummary:
          parsed.data.status === "SUBMITTED" && internal.status === "DRAFT"
            ? `Submitted request ${internal.referenceCode}.`
            : parsed.data.status === "CANCELLED"
            ? `Cancelled request ${internal.referenceCode}.`
            : `Updated draft ${internal.referenceCode}.`,
      }
    );

    const justSubmitted = parsed.data.status === "SUBMITTED" && internal.status === "DRAFT";
    let emailNotification = null;
    if (justSubmitted && service && updated) {
      // Queue durable lifecycle emails first (outbox pattern — request is already saved)
      const companyRecipient = (
        process.env.COMPANY_NOTIFICATION_EMAIL ||
        process.env.SERVICE_CENTRE_EMAIL ||
        process.env.CONTACT_RECEIVER_EMAIL ||
        process.env.CONTACT_EMAIL ||
        process.env.SMTP_USER ||
        ""
      ).trim();
      await enqueueLifecycleEmail({
        eventKey: "CUSTOMER_ACKNOWLEDGEMENT",
        toEmail: updated.contactEmail,
        toName: updated.contactName,
        payload: {
          referenceCode: updated.referenceCode,
          serviceTitle: service.title,
          recipientName: updated.contactName,
          statusLabel: updated.status,
          actionUrl: `/services/status/${encodeURIComponent(updated.referenceCode)}`,
        },
      }).catch(() => null);
      if (companyRecipient) {
        await enqueueLifecycleEmail({
          eventKey: "ADMIN_NOTIFICATION",
          toEmail: companyRecipient,
          payload: {
            referenceCode: updated.referenceCode,
            serviceTitle: service.title,
            statusLabel: updated.status,
            actionUrl: `/AdminServiceCentre`,
          },
        }).catch(() => null);
      }
      emailNotification = await sendServiceRequestSubmissionEmails(service, updated).catch(
        (err) => {
          console.error("[ServiceCentre] Email dispatch error on submit:", err);
          return {
            requesterStatus: "FAILED" as const,
            companyStatus: "FAILED" as const,
            note: "Request saved safely. Email delivery queued for retry.",
          };
        }
      );
    }

    return sendApi(
      req,
      res,
      200,
      updated ? { ...updated, ...(emailNotification ? { emailNotification } : {}) } : updated
    );
  } catch {
    return sendApi(req, res, 500, null, "Unable to update this service request.");
  }
});

// ============================================================================
// 3. VERSIONED ESTIMATES (POST /requests/:id/estimates, POST /estimates/:id/accept)
// ============================================================================
v1ServiceCentreRouter.post(
  "/requests/:id/estimates",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = createEstimateSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) {
        return sendApi(req, res, 404, null, "Service request not found.");
      }
      const created = await createEstimateVersionRecord({
        requestId: internal.id,
        currency: parsed.data.currency,
        priceKind: parsed.data.priceKind,
        taxRatePercent: parsed.data.taxRatePercent,
        depositAmount: parsed.data.depositAmount,
        validUntil: parsed.data.validUntil ?? null,
        exclusions: parsed.data.exclusions,
        corporatePoRequired: parsed.data.corporatePoRequired,
        corporatePoRule: parsed.data.corporatePoRule,
        notes: parsed.data.notes,
        createdByUserId: req.user?.userId ?? null,
        actorEmail: req.user?.email || "",
        actorRole: req.user?.role || "staff",
        lineItems: parsed.data.lineItems,
      });
      return sendApi(req, res, 201, created);
    } catch {
      return sendApi(req, res, 500, null, "Unable to create estimate right now.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/estimates/:id/accept",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    const estId = Number(req.params.id);
    if (!Number.isInteger(estId) || estId <= 0) {
      return sendApi(req, res, 400, null, "Invalid estimate ID.");
    }

    try {
      const est = await getEstimateVersionById(estId);
      if (!est) {
        return sendApi(req, res, 404, null, "Estimate not found.");
      }
      const internal = await getServiceRequestInternalByIdOrRef(est.requestId);
      if (!internal) {
        return sendApi(req, res, 404, null, "Associated service request not found.");
      }
      const allowed = await canAccessRequest(req, internal);
      if (!allowed) {
        return sendApi(req, res, req.user ? 403 : 401, null, "You cannot accept this estimate.");
      }
      if (est.status === "SUPERSEDED" || est.status === "DECLINED") {
        return sendApi(req, res, 409, null, "This estimate version is no longer active.");
      }

      const accepted = await acceptEstimateVersionRecord(estId, {
        userId: req.user?.userId ?? null,
        email: req.user?.email || internal.contactEmail,
        role: req.user?.role || "guest",
      });
      return sendApi(req, res, 200, accepted);
    } catch {
      return sendApi(req, res, 500, null, "Unable to accept estimate right now.");
    }
  }
);

// ============================================================================
// 4. PAYMENT INTENTS & RECEIPT METADATA (POST /payments/intents, GET /payments/:id)
// ============================================================================
v1ServiceCentreRouter.post(
  "/payments/intents",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = createPaymentIntentSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const internal = await getServiceRequestInternalByIdOrRef(parsed.data.requestId);
      if (!internal) {
        return sendApi(req, res, 404, null, "Service request not found.");
      }
      const allowed = await canAccessRequest(req, internal);
      if (!allowed) {
        return sendApi(req, res, req.user ? 403 : 401, null, "You do not have access to this request.");
      }

      const idempotencyKey = extractIdempotencyKey(req);
      if (idempotencyKey) {
        const scope = `payment_intent:${internal.id}`;
        const existing = await getIdempotencyRecord(scope, idempotencyKey);
        if (existing) {
          return sendApi(req, res, 200, existing);
        }
      }

      // Compute authoritative amount strictly on the server
      const detail = await getServiceRequestDetailById(internal.id);
      let estimateVersionId: number | null = null;
      let amount = detail?.service?.startingPrice || 0;
      let currency = detail?.service?.currency || "LKR";

      if (parsed.data.estimateVersionId) {
        const chosen = detail?.estimates.find((e) => e.id === parsed.data.estimateVersionId);
        if (!chosen) {
          return sendApi(req, res, 404, null, "Estimate version not found for this request.");
        }
        estimateVersionId = chosen.id;
        amount = chosen.totalAmount;
        currency = chosen.currency;
      } else {
        const acceptedEst = detail?.estimates.find((e) => e.status === "ACCEPTED");
        const sentEst = detail?.estimates.find((e) => e.status === "SENT");
        const target = acceptedEst || sentEst;
        if (target) {
          estimateVersionId = target.id;
          amount = target.totalAmount;
          currency = target.currency;
        }
      }

      if (amount <= 0) {
        return sendApi(
          req,
          res,
          400,
          null,
          "An approved staff estimate or approved price list amount is required before starting payment."
        );
      }

      let bookingId: number | null = null;
      if (parsed.data.bookingId) {
        const b = detail?.bookings.find((item) => item.id === parsed.data.bookingId);
        if (!b) {
          return sendApi(req, res, 404, null, "Booking not found for this request.");
        }
        bookingId = b.id;
      }

      let receiptUploadId: number | null = null;
      if (parsed.data.receiptFileName) {
        const uploadMeta = await createPrivateUploadMetadataRecord({
          requestId: internal.id,
          userId: req.user?.userId ?? internal.userId,
          companyId: internal.companyId,
          fileName: parsed.data.receiptFileName,
          mimeType: parsed.data.receiptMimeType || "application/pdf",
          sizeBytes: parsed.data.receiptSizeBytes || 1024,
          storageScope: "PRIVATE_RECEIPT",
        });
        receiptUploadId = uploadMeta.id;
      }

      const payment = await createPaymentIntentRecord({
        requestId: internal.id,
        estimateVersionId,
        bookingId,
        userId: req.user?.userId ?? internal.userId,
        companyId: internal.companyId,
        method: parsed.data.method,
        currency,
        amount,
        receiptUploadId,
        markReceiptSubmitted: Boolean(parsed.data.markReceiptSubmitted || receiptUploadId),
        actorEmail: req.user?.email || internal.contactEmail,
        actorRole: req.user?.role || "guest",
      });

      if (idempotencyKey && payment) {
        await saveIdempotencyRecord(`payment_intent:${internal.id}`, idempotencyKey, internal.id, payment);
      }

      return sendApi(req, res, 201, payment);
    } catch {
      return sendApi(req, res, 500, null, "Unable to create payment intent right now.");
    }
  }
);

v1ServiceCentreRouter.get("/payments/:id", optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const payment = await getPaymentByIdOrRef(String(req.params.id));
    if (!payment) {
      return sendApi(req, res, 404, null, "Payment record not found.");
    }
    const internal = await getServiceRequestInternalByIdOrRef(payment.requestId);
    if (!internal || !(await canAccessRequest(req, internal))) {
      return sendApi(req, res, req.user ? 403 : 401, null, "You do not have access to this payment.");
    }
    return sendApi(req, res, 200, payment);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load payment record.");
  }
});

// ============================================================================
// 5. BOOKINGS (POST /bookings, /bookings/:id/reschedule, /bookings/:id/cancel)
// ============================================================================
v1ServiceCentreRouter.post("/bookings", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createBookingSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }

  try {
    const internal = await getServiceRequestInternalByIdOrRef(parsed.data.requestId);
    if (!internal) {
      return sendApi(req, res, 404, null, "Service request not found.");
    }
    if (!(await canAccessRequest(req, internal))) {
      return sendApi(req, res, req.user ? 403 : 401, null, "You do not have access to book for this request.");
    }

    const idempotencyKey = extractIdempotencyKey(req);
    if (idempotencyKey) {
      const existing = await getIdempotencyRecord(`booking:${internal.id}`, idempotencyKey);
      if (existing) {
        return sendApi(req, res, 200, existing);
      }
    }

    const booking = await createCentreBookingRecord({
      requestId: internal.id,
      userId: req.user?.userId ?? internal.userId,
      companyId: internal.companyId,
      preferredDate: parsed.data.preferredDate,
      timeWindow: parsed.data.timeWindow,
      serviceAddress: parsed.data.serviceAddress,
      notes: parsed.data.notes,
      actorEmail: req.user?.email || internal.contactEmail,
      actorRole: req.user?.role || "guest",
    });

    if (idempotencyKey && booking) {
      await saveIdempotencyRecord(`booking:${internal.id}`, idempotencyKey, internal.id, booking);
    }

    return sendApi(req, res, 201, booking);
  } catch {
    return sendApi(req, res, 500, null, "Unable to save your booking request right now.");
  }
});

v1ServiceCentreRouter.post(
  "/bookings/:id/reschedule",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = rescheduleBookingSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const booking = await getCentreBookingByIdOrRef(String(req.params.id));
      if (!booking) {
        return sendApi(req, res, 404, null, "Booking not found.");
      }
      const internal = await getServiceRequestInternalByIdOrRef(booking.requestId);
      if (!internal || !(await canAccessRequest(req, internal))) {
        return sendApi(req, res, req.user ? 403 : 401, null, "You do not have access to reschedule this booking.");
      }

      const updated = await rescheduleCentreBookingRecord(
        booking.id,
        {
          preferredDate: parsed.data.preferredDate,
          timeWindow: parsed.data.timeWindow,
          notes: parsed.data.notes,
        },
        {
          userId: req.user?.userId ?? null,
          email: req.user?.email || internal.contactEmail,
          role: req.user?.role || "guest",
        }
      );
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to reschedule booking right now.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/bookings/:id/cancel",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = cancelBookingSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const booking = await getCentreBookingByIdOrRef(String(req.params.id));
      if (!booking) {
        return sendApi(req, res, 404, null, "Booking not found.");
      }
      const internal = await getServiceRequestInternalByIdOrRef(booking.requestId);
      if (!internal || !(await canAccessRequest(req, internal))) {
        return sendApi(req, res, req.user ? 403 : 401, null, "You do not have access to cancel this booking.");
      }

      const updated = await cancelCentreBookingRecord(booking.id, parsed.data.reason, {
        userId: req.user?.userId ?? null,
        email: req.user?.email || internal.contactEmail,
        role: req.user?.role || "guest",
      });
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to cancel booking right now.");
    }
  }
);

// ============================================================================
// 6. CLAIMS (POST /claims)
// ============================================================================
v1ServiceCentreRouter.post("/claims", optionalAuth, async (req: AuthRequest, res: Response) => {
  const parsed = createClaimSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
  }

  try {
    let requestId: number | null = null;
    let companyId: number | null = null;
    let actorEmail = req.user?.email || "";

    if (parsed.data.requestId !== undefined && parsed.data.requestId !== null) {
      const internal = await getServiceRequestInternalByIdOrRef(parsed.data.requestId);
      if (!internal) {
        return sendApi(req, res, 404, null, "Referenced service request not found.");
      }
      if (!(await canAccessRequest(req, internal))) {
        return sendApi(req, res, req.user ? 403 : 401, null, "You do not have access to file a claim on this request.");
      }
      requestId = internal.id;
      companyId = internal.companyId;
      actorEmail = actorEmail || internal.contactEmail;
    }

    const created = await createServiceClaimRecord({
      requestId,
      bookingId: parsed.data.bookingId ?? null,
      userId: req.user?.userId ?? null,
      companyId,
      claimType: parsed.data.claimType,
      subject: parsed.data.subject,
      description: parsed.data.description,
      actorEmail,
      actorRole: req.user?.role || "guest",
    });

    return sendApi(req, res, 201, created);
  } catch {
    return sendApi(req, res, 500, null, "Unable to submit your claim right now.");
  }
});

// ============================================================================
// 7. ACCOUNT ENDPOINTS (GET /account/requests, PATCH /account/notification-preferences)
// ============================================================================
v1ServiceCentreRouter.get("/account/requests", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.userId;
    if (!userId) {
      return sendApi(req, res, 401, null, "Please sign in to view your requests.");
    }
    const companyIds = await resolveUserCompanyIds(userId, req.user?.email);
    const [requests, prefs] = await Promise.all([
      listRequestsForAccount(userId, companyIds),
      getOrCreateNotificationPreference({ userId, email: req.user?.email }),
    ]);

    return sendApi(req, res, 200, {
      requests,
      companyIds,
      notificationPreferences: prefs
        ? {
            emailTransactional: prefs.emailTransactional,
            emailMarketing: prefs.emailMarketing,
            whatsappTransactional: prefs.whatsappTransactional,
            whatsappMarketing: prefs.whatsappMarketing,
            smsTransactional: prefs.smsTransactional,
            smsMarketing: prefs.smsMarketing,
          }
        : null,
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load your service requests.");
  }
});

v1ServiceCentreRouter.patch(
  "/account/notification-preferences",
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = updateNotificationPrefsSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const updated = await updateNotificationPreference(
        { userId: req.user?.userId, email: req.user?.email },
        parsed.data
      );
      if (!updated) {
        return sendApi(req, res, 404, null, "Notification preferences profile not found.");
      }
      return sendApi(req, res, 200, {
        emailTransactional: updated.emailTransactional,
        emailMarketing: updated.emailMarketing,
        whatsappTransactional: updated.whatsappTransactional,
        whatsappMarketing: updated.whatsappMarketing,
        smsTransactional: updated.smsTransactional,
        smsMarketing: updated.smsMarketing,
      });
    } catch {
      return sendApi(req, res, 500, null, "Unable to update notification preferences.");
    }
  }
);

// ============================================================================
// 8. PROTECTED ADMIN ROUTES
// ============================================================================
v1ServiceCentreRouter.get(
  "/admin/service-centre/overview",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const [requests, payments, claims, companies, auditEvents, appointmentSlots] = await Promise.all([
        listAllServiceRequestsAdmin(),
        listAllServicePaymentsAdmin(),
        listServiceClaimsAdmin(),
        listCorporateAccounts(),
        listServiceAuditEvents({ limit: 50 }),
        listAppointmentSlots({ includeInactive: true }),
      ]);
      return sendApi(req, res, 200, {
        counts: {
          totalRequests: requests.length,
          openRequests: requests.filter((r) => r.status !== "COMPLETED" && r.status !== "CANCELLED").length,
          pendingReceipts: payments.filter((p) => p.receiptStatus === "RECEIPT_SUBMITTED").length,
          openClaims: claims.filter((c) => c.status === "OPEN" || c.status === "IN_REVIEW").length,
          companies: companies.length,
          publishedSlots: appointmentSlots.filter((s) => s.isActive).length,
        },
        requests,
        payments,
        claims,
        companies,
        auditEvents,
        appointmentSlots,
        privateStorageStatus: getPrivateStorageStatus(),
      });
    } catch {
      return sendApi(req, res, 500, null, "Unable to load Service Centre admin overview.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/requests",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      return sendApi(req, res, 200, await listAllServiceRequestsAdmin());
    } catch {
      return sendApi(req, res, 500, null, "Unable to list service requests.");
    }
  }
);

v1ServiceCentreRouter.patch(
  "/admin/service-centre/requests/:id/status",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = adminUpdateRequestStatusSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) {
        return sendApi(req, res, 404, null, "Service request not found.");
      }
      const updated = await updateServiceRequestRecord(
        internal.id,
        { status: parsed.data.status },
        {
          userId: req.user?.userId ?? null,
          email: req.user?.email || "",
          role: req.user?.role || "staff",
          auditAction: "ADMIN_STATUS_CHANGED",
          auditSummary: `Status changed to ${parsed.data.status}${parsed.data.note ? `: ${parsed.data.note}` : "."}`,
        }
      );
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to update request status.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/payments/:id/verify",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = adminVerifyPaymentReceiptSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const payment = await getPaymentByIdOrRef(String(req.params.id));
      if (!payment) {
        return sendApi(req, res, 404, null, "Payment record not found.");
      }
      const updated = await verifyPaymentReceiptAdmin(
        payment.id,
        parsed.data.decision,
        parsed.data.note,
        {
          userId: req.user?.userId ?? null,
          email: req.user?.email || "",
          role: req.user?.role || "staff",
        }
      );
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to verify payment receipt.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/claims",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      return sendApi(req, res, 200, await listServiceClaimsAdmin());
    } catch {
      return sendApi(req, res, 500, null, "Unable to load claims.");
    }
  }
);

v1ServiceCentreRouter.patch(
  "/admin/service-centre/claims/:id",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = adminUpdateClaimSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return sendApi(req, res, 400, null, "Invalid claim ID.");
    }

    try {
      const updated = await updateServiceClaimAdmin(id, parsed.data.status, parsed.data.resolutionNote, {
        userId: req.user?.userId ?? null,
        email: req.user?.email || "",
        role: req.user?.role || "staff",
      });
      if (!updated) {
        return sendApi(req, res, 404, null, "Claim not found.");
      }
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to update claim.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/companies",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const [accounts, members] = await Promise.all([
        listCorporateAccounts(),
        listCorporateMembers(),
      ]);
      const data = accounts.map((acc) => ({
        ...acc,
        members: members.filter((m) => m.corporateAccountId === acc.id),
      }));
      return sendApi(req, res, 200, data);
    } catch {
      return sendApi(req, res, 500, null, "Unable to load companies.");
    }
  }
);

const VALID_CORPORATE_SECTORS: readonly CorporateSector[] = [
  "ARCHITECT",
  "CONTRACTOR",
  "INTERIOR_DESIGNER",
  "HOTEL",
  "PROPERTY_DEVELOPER",
  "COMMERCIAL_RETAIL",
];

const VALID_MEMBER_ROLES: readonly CorporateMemberRole[] = [
  "ORG_ADMIN",
  "FINANCE_APPROVER",
  "PROCUREMENT_OFFICER",
  "VIEWER",
];

function resolveCorporateSector(raw?: string): CorporateSector {
  const normalized = (raw || "").trim().toUpperCase();
  return VALID_CORPORATE_SECTORS.includes(normalized as CorporateSector)
    ? (normalized as CorporateSector)
    : "COMMERCIAL_RETAIL";
}

function resolveMemberRole(raw?: string): CorporateMemberRole {
  const normalized = (raw || "").trim().toUpperCase();
  return VALID_MEMBER_ROLES.includes(normalized as CorporateMemberRole)
    ? (normalized as CorporateMemberRole)
    : "PROCUREMENT_OFFICER";
}

v1ServiceCentreRouter.post(
  "/admin/service-centre/companies",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = adminCreateCompanySchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const created = await enrollCorporateAccount({
        companyName: parsed.data.companyName,
        sector: resolveCorporateSector(parsed.data.sector),
        primaryContactName: parsed.data.primaryContactName,
        primaryContactEmail: parsed.data.primaryContactEmail,
        primaryContactPhone: parsed.data.primaryContactPhone,
        billingAddress: parsed.data.billingAddress,
      });
      return sendApi(req, res, 201, created);
    } catch {
      return sendApi(req, res, 500, null, "Unable to create company account.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/companies/:id/members",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const companyId = Number(req.params.id);
    if (!Number.isInteger(companyId) || companyId <= 0) {
      return sendApi(req, res, 400, null, "Invalid company ID.");
    }
    const parsed = adminAddCompanyMemberSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }

    try {
      const resolvedRole = resolveMemberRole(parsed.data.role);
      const member = await addCorporateMember({
        corporateAccountId: companyId,
        name: parsed.data.name,
        email: parsed.data.email,
        role: resolvedRole,
        approvalLimitAmount: 0,
        canIssuePo: resolvedRole !== "VIEWER",
      });
      return sendApi(req, res, 201, member);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "Corporate account not found.") {
        return sendApi(req, res, 404, null, "Company account not found.");
      }
      return sendApi(req, res, 500, null, "Unable to add company member.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/audit-events",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const reqIdParam = req.query.requestId ? Number(req.query.requestId) : undefined;
      const events = await listServiceAuditEvents({
        requestId: reqIdParam && Number.isInteger(reqIdParam) ? reqIdParam : undefined,
        limit: 100,
      });
      return sendApi(req, res, 200, events);
    } catch {
      return sendApi(req, res, 500, null, "Unable to load audit events.");
    }
  }
);

// ============================================================================
// 9. AVAILABILITY, ON-SITE CONTACTS/CONSENT, WORK ORDERS & DELIVERY EVENTS
// ============================================================================

v1ServiceCentreRouter.get("/availability", async (req: Request, res: Response) => {
  try {
    const date = typeof req.query.date === "string" ? req.query.date : undefined;
    const category = typeof req.query.category === "string" ? req.query.category : undefined;
    const slots = await listAppointmentSlots({ date, category, includeInactive: false });
    return sendApi(req, res, 200, {
      slots,
      message:
        slots.length === 0
          ? "No published visit slots are configured yet. Submit your preferred date and our team will confirm availability."
          : null,
    });
  } catch {
    return sendApi(req, res, 500, null, "Unable to load visit availability right now.");
  }
});

v1ServiceCentreRouter.get(
  "/admin/service-centre/availability",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const slots = await listAppointmentSlots({ includeInactive: true });
      return sendApi(req, res, 200, slots);
    } catch {
      return sendApi(req, res, 500, null, "Unable to load appointment slots.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/availability",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = createAppointmentSlotSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const created = await createAppointmentSlotRecord(parsed.data, {
        userId: req.user?.userId ?? null,
        email: req.user?.email || "",
        role: req.user?.role || "staff",
      });
      return sendApi(req, res, 201, created);
    } catch {
      return sendApi(req, res, 500, null, "Unable to publish appointment slot.");
    }
  }
);

v1ServiceCentreRouter.patch(
  "/admin/service-centre/availability/:id",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const slotId = Number(req.params.id);
    if (!Number.isInteger(slotId) || slotId <= 0) {
      return sendApi(req, res, 400, null, "Invalid slot ID.");
    }
    const parsed = updateAppointmentSlotSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const updated = await updateAppointmentSlotRecord(slotId, parsed.data, {
        userId: req.user?.userId ?? null,
        email: req.user?.email || "",
        role: req.user?.role || "staff",
      });
      if (!updated) {
        return sendApi(req, res, 404, null, "Appointment slot not found.");
      }
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to update appointment slot.");
    }
  }
);

v1ServiceCentreRouter.patch(
  "/requests/:id/contacts-consent",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = updateContactsConsentSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) {
        return sendApi(req, res, 404, null, "Service request not found.");
      }
      const allowed = await canAccessRequest(req, internal);
      if (!allowed) {
        return sendApi(
          req,
          res,
          req.user ? 403 : 401,
          null,
          "You do not have permission to update contacts for this request."
        );
      }
      const updated = await updateContactsConsentRecord(internal.id, parsed.data, {
        userId: req.user?.userId ?? null,
        email: req.user?.email || internal.contactEmail,
        role: req.user?.role || "guest",
      });
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to save contact and consent preferences.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/requests/:id/delivery-events",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) {
        return sendApi(req, res, 404, null, "Service request not found.");
      }
      const allowed = await canAccessRequest(req, internal);
      if (!allowed) {
        return sendApi(
          req,
          res,
          req.user ? 403 : 401,
          null,
          "You do not have permission to view delivery updates for this request."
        );
      }
      const events = await listDeliveryEventsForRequest(internal.id);
      return sendApi(req, res, 200, {
        events,
        latestUpdateAt: events[0]?.recordedAt || null,
      });
    } catch {
      return sendApi(req, res, 500, null, "Unable to load delivery updates.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/requests/:id/assign",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = assignWorkOrderSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) {
        return sendApi(req, res, 404, null, "Service request not found.");
      }
      const updated = await assignWorkOrderStaffRecord(internal.id, parsed.data, {
        userId: req.user?.userId ?? null,
        email: req.user?.email || "",
        role: req.user?.role || "staff",
      });
      return sendApi(req, res, 200, updated);
    } catch {
      return sendApi(req, res, 500, null, "Unable to assign staff contact.");
    }
  }
);

v1ServiceCentreRouter.patch(
  "/admin/service-centre/requests/:id/work-order",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = updateWorkOrderSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) {
        return sendApi(req, res, 404, null, "Service request not found.");
      }
      const updated = await updateWorkOrderRecord(
        internal.id,
        {
          ...parsed.data,
          checklist: parsed.data.checklist?.map((item) => ({
            ...item,
            updatedAt: item.updatedAt ?? new Date().toISOString(),
          })),
          completionEvidence: parsed.data.completionEvidence?.map((ev) => ({
            ...ev,
            recordedAt: ev.recordedAt || new Date().toISOString(),
          })),
        },
        {
          userId: req.user?.userId ?? null,
          email: req.user?.email || "",
          role: req.user?.role || "staff",
        }
      );
      return sendApi(req, res, 200, {
        workOrder: updated,
        privateStorageStatus: getPrivateStorageStatus(),
      });
    } catch {
      return sendApi(req, res, 500, null, "Unable to update work order details.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/requests/:id/delivery-events",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = createDeliveryEventSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) {
        return sendApi(req, res, 404, null, "Service request not found.");
      }
      const created = await createDeliveryEventRecord(
        {
          requestId: internal.id,
          bookingId: parsed.data.bookingId ?? null,
          eventStatus: parsed.data.eventStatus,
          summary: parsed.data.summary,
          locationNote: parsed.data.locationNote,
        },
        {
          userId: req.user?.userId ?? null,
          email: req.user?.email || "",
          role: req.user?.role || "staff",
        }
      );
      return sendApi(req, res, 201, created);
    } catch {
      return sendApi(req, res, 500, null, "Unable to record delivery event.");
    }
  }
);

// ============================================================================
// SERVICE CARD DESIGNER & HTML EMAIL PREVIEW / STATUS ROUTES
// ============================================================================

const SERVICE_CARD_UPLOADS_DIR = path.resolve(process.cwd(), "public", "uploads", "service-cards");
if (!fs.existsSync(SERVICE_CARD_UPLOADS_DIR)) {
  fs.mkdirSync(SERVICE_CARD_UPLOADS_DIR, { recursive: true });
}

const ALLOWED_CARD_IMAGE_TYPES = new Map<string, string>([
  ["image/png", ".png"],
  ["image/jpeg", ".jpg"],
  ["image/jpg", ".jpg"],
  ["image/webp", ".webp"],
]);

function verifyCardImageMagicBytes(filePath: string, ext: string): boolean {
  try {
    const fd = fs.openSync(filePath, "r");
    const header = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, header, 0, 16, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return false;
    if (ext === ".png") {
      return (
        bytesRead >= 8 &&
        header[0] === 0x89 &&
        header[1] === 0x50 &&
        header[2] === 0x4e &&
        header[3] === 0x47
      );
    }
    if (ext === ".jpg") {
      return header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    }
    if (ext === ".webp") {
      return (
        bytesRead >= 12 &&
        header.subarray(0, 4).toString("ascii") === "RIFF" &&
        header.subarray(8, 12).toString("ascii") === "WEBP"
      );
    }
    return false;
  } catch {
    return false;
  }
}

const cardImageStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, SERVICE_CARD_UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_CARD_IMAGE_TYPES.get((file.mimetype || "").toLowerCase()) || ".png";
    cb(null, `card-${Date.now()}-${randomBytes(4).toString("hex")}${ext}`);
  },
});

const cardImageUpload = multer({
  storage: cardImageStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const mime = (file.mimetype || "").toLowerCase();
    if (!ALLOWED_CARD_IMAGE_TYPES.has(mime)) {
      cb(new Error("Only PNG, JPEG, or WebP images are allowed for service cards."));
      return;
    }
    cb(null, true);
  },
});

v1ServiceCentreRouter.get("/services/card-configs", async (req: Request, res: Response) => {
  try {
    const configs = await listServiceCardConfigsMap();
    return sendApi(req, res, 200, configs);
  } catch {
    return sendApi(req, res, 500, null, "Unable to load service card designs.");
  }
});

v1ServiceCentreRouter.post(
  "/admin/service-centre/card-configs/upload-image",
  requireAdminOrStaff,
  (req: AuthRequest, res: Response) => {
    cardImageUpload.single("image")(req, res, (err: unknown) => {
      if (err) {
        return sendApi(req, res, 400, null, err instanceof Error ? err.message : "Image upload failed.");
      }
      if (!req.file) {
        return sendApi(req, res, 400, null, "Please select a PNG, JPEG, or WebP image file.");
      }
      const ext = path.extname(req.file.filename).toLowerCase();
      const fullPath = path.resolve(SERVICE_CARD_UPLOADS_DIR, req.file.filename);
      if (!fullPath.startsWith(SERVICE_CARD_UPLOADS_DIR + path.sep) || !verifyCardImageMagicBytes(fullPath, ext)) {
        try {
          if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
        } catch {
          // ignore
        }
        return sendApi(req, res, 400, null, "Uploaded file did not match a valid PNG, JPEG, or WebP image.");
      }
      return sendApi(req, res, 201, {
        imageUrl: `/uploads/service-cards/${req.file.filename}`,
        fileName: req.file.filename,
        sizeBytes: req.file.size,
      });
    });
  }
);

v1ServiceCentreRouter.patch(
  "/admin/service-centre/card-configs/:slug",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const service = await getServiceDefinitionBySlug(slug);
    if (!service) return sendApi(req, res, 404, null, "Service not found.");
    const parsed = updateServiceCardConfigSchema.safeParse(req.body || {});
    if (!parsed.success) return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    try {
      const saved = await upsertServiceCardConfig(slug, parsed.data, req.user?.email || "");
      await recordServiceAuditEvent({
        entityType: "SERVICE_CARD_CONFIG",
        entityId: slug,
        actorUserId: req.user?.userId ?? null,
        actorEmail: req.user?.email || "",
        actorRole: req.user?.role || "admin",
        action: "CARD_DESIGN_UPDATED",
        summary: `Updated card design for ${service.title} (${parsed.data.backgroundMode}, effect: ${parsed.data.effect}).`,
      });
      return sendApi(req, res, 200, saved);
    } catch {
      return sendApi(req, res, 500, null, "Unable to save card design.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/card-configs/:slug/reset",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const service = await getServiceDefinitionBySlug(slug);
    if (!service) return sendApi(req, res, 404, null, "Service not found.");
    try {
      const reset = await resetServiceCardConfig(slug);
      await recordServiceAuditEvent({
        entityType: "SERVICE_CARD_CONFIG",
        entityId: slug,
        actorUserId: req.user?.userId ?? null,
        actorEmail: req.user?.email || "",
        actorRole: req.user?.role || "admin",
        action: "CARD_DESIGN_RESET",
        summary: `Reset card design for ${service.title} to default preset.`,
      });
      return sendApi(req, res, 200, reset || getDefaultCardConfig(slug, service.title));
    } catch {
      return sendApi(req, res, 500, null, "Unable to reset card design.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/email-status",
  requireAdminOrStaff,
  (req: AuthRequest, res: Response) => {
    return sendApi(req, res, 200, getServiceEmailSmtpStatus());
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/email-preview/:slug",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const slug = String(req.params.slug || "").trim().toLowerCase();
    const service = await getServiceDefinitionBySlug(slug);
    if (!service) return sendApi(req, res, 404, null, "Service not found.");
    const sampleRequest = buildSamplePreviewRequest(service);
    const requester = renderRequesterConfirmationEmail(service, sampleRequest);
    const company = renderCompanyNotificationEmail(service, sampleRequest);
    return sendApi(req, res, 200, {
      smtpStatus: getServiceEmailSmtpStatus(),
      requester,
      company,
    });
  }
);

// ============================================================================
// TASK 2 — PRIVATE FILE UPLOAD, AUTHORIZED STREAMING & REMOVAL
// ============================================================================

const privateUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PRIVATE_UPLOAD_BYTES, files: 1 },
}).single("file");

async function canAccessPrivateUpload(
  req: AuthRequest,
  upload: { userId: number | null; companyId: number | null; requestId: number | null }
): Promise<boolean> {
  if (req.user && isOperatorRole(req.user.role)) return true;
  if (req.user && upload.userId && req.user.userId === upload.userId) return true;
  if (req.user && upload.companyId) {
    const companyIds = await resolveUserCompanyIds(req.user.userId, req.user.email);
    if (companyIds.includes(upload.companyId)) return true;
  }
  const rawToken =
    (typeof req.headers["x-resume-token"] === "string" ? req.headers["x-resume-token"] : "") ||
    (typeof req.query.resumeToken === "string" ? req.query.resumeToken : "");
  if (rawToken && upload.requestId) {
    const internal = await getServiceRequestInternalByIdOrRef(upload.requestId);
    if (internal && verifyResumeToken(rawToken, internal.resumeTokenHash)) return true;
  }
  return false;
}

const privateUploadRateBucket = new Map<string, number[]>();
const PRIVATE_UPLOAD_WINDOW_MS = 10 * 60 * 1000;
const PRIVATE_UPLOAD_MAX_PER_WINDOW = 30;

function checkPrivateUploadRateLimit(ip: string): boolean {
  const now = Date.now();
  const key = ip || "unknown";
  const recent = (privateUploadRateBucket.get(key) || []).filter(
    (ts) => now - ts < PRIVATE_UPLOAD_WINDOW_MS
  );
  if (recent.length >= PRIVATE_UPLOAD_MAX_PER_WINDOW) {
    privateUploadRateBucket.set(key, recent);
    return false;
  }
  recent.push(now);
  privateUploadRateBucket.set(key, recent);
  return true;
}

v1ServiceCentreRouter.post(
  "/uploads/private",
  optionalAuth,
  (req: AuthRequest, res: Response) => {
    const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
    if (!checkPrivateUploadRateLimit(clientIp)) {
      return sendApi(
        req,
        res,
        429,
        null,
        "Too many document uploads from this connection. Please wait a few minutes and try again."
      );
    }

    privateUploadMiddleware(req, res, async (err: unknown) => {
      if (err) {
        const msg = err instanceof Error ? err.message : "Upload failed.";
        return sendApi(req, res, 400, null, msg);
      }
      if (!req.file || !req.file.buffer) {
        return sendApi(req, res, 400, null, "Choose a file to upload.");
      }

      try {
        const rawScope = String(req.body?.scope || "PRIVATE_REQUEST").toUpperCase();
        const storageScope:
          | "PRIVATE_REQUEST"
          | "PRIVATE_RECEIPT"
          | "PRIVATE_CLAIM"
          | "PRIVATE_SUPPLIER"
          | "PRIVATE_CUSTOMER" =
          rawScope === "PRIVATE_RECEIPT"
            ? "PRIVATE_RECEIPT"
            : rawScope === "PRIVATE_CLAIM"
            ? "PRIVATE_CLAIM"
            : rawScope === "PRIVATE_SUPPLIER"
            ? "PRIVATE_SUPPLIER"
            : rawScope === "PRIVATE_CUSTOMER"
            ? "PRIVATE_CUSTOMER"
            : "PRIVATE_REQUEST";

        const requestIdRaw = req.body?.requestId ? Number(req.body.requestId) : null;
        let linkedRequestId: number | null = null;
        let linkedCompanyId: number | null = null;
        if (requestIdRaw && Number.isInteger(requestIdRaw) && requestIdRaw > 0) {
          const internal = await getServiceRequestInternalByIdOrRef(requestIdRaw);
          if (!internal) return sendApi(req, res, 404, null, "Linked request not found.");
          const rawToken =
            typeof req.headers["x-resume-token"] === "string" ? req.headers["x-resume-token"] : "";
          const allowed =
            (req.user && isOperatorRole(req.user.role)) ||
            (req.user && internal.userId === req.user.userId) ||
            verifyResumeToken(rawToken, internal.resumeTokenHash);
          if (!allowed) return sendApi(req, res, 403, null, "Not authorized to attach files here.");
          linkedRequestId = internal.id;
          linkedCompanyId = internal.companyId ?? null;
        }

        const uploadRef = `UPL-${Date.now().toString(36).toUpperCase()}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;

        const stored = await savePrivateBuffer({
          scope: storageScope,
          uploadRef,
          originalName: req.file.originalname || "document",
          buffer: req.file.buffer,
        });

        const record = await createPrivateUploadMetadataRecord({
          uploadRef,
          requestId: linkedRequestId,
          userId: req.user?.userId ?? null,
          companyId: linkedCompanyId,
          fileName: stored.safeFileName,
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          storageScope,
          storageKey: stored.storageKey,
          checksumSha256: stored.checksumSha256,
        });

        return sendApi(req, res, 201, {
          uploadRef: record.uploadRef,
          fileName: record.fileName,
          mimeType: record.mimeType,
          sizeBytes: record.sizeBytes,
          checksumSha256: record.checksumSha256,
          encryptedAtRest: stored.encryptedAtRest,
          security: stored.security,
          downloadUrl: `/api/v1/uploads/private/${encodeURIComponent(record.uploadRef)}`,
        });
      } catch (uploadErr) {
        const msg = uploadErr instanceof Error ? uploadErr.message : "File rejected.";
        return sendApi(req, res, 400, null, msg);
      }
    });
  }
);

v1ServiceCentreRouter.get(
  "/uploads/private/:uploadRef",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const uploadRef = String(req.params.uploadRef || "").trim();
      const record = await getPrivateUploadByRef(uploadRef);
      if (!record) return sendApi(req, res, 404, null, "File not found.");

      const allowed = await canAccessPrivateUpload(req, record);
      if (!allowed) {
        return sendApi(req, res, 403, null, "Sign in as the owner or staff to view this file.");
      }

      const buffer = await readPrivateBuffer(record.storageKey);
      const inline = isInlineSafeImageMime(record.mimeType) && req.query.download !== "1";
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Cache-Control", "private, no-store, max-age=0");
      res.setHeader("Content-Type", record.mimeType);
      res.setHeader(
        "Content-Disposition",
        `${inline ? "inline" : "attachment"}; filename="${record.fileName.replace(/[\r\n"\\]/g, "")}"`
      );
      return res.status(200).send(buffer);
    } catch {
      return sendApi(req, res, 404, null, "File unavailable.");
    }
  }
);

v1ServiceCentreRouter.delete(
  "/uploads/private/:uploadRef",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const uploadRef = String(req.params.uploadRef || "").trim();
      const record = await getPrivateUploadByRef(uploadRef);
      if (!record) return sendApi(req, res, 404, null, "File not found.");

      const allowed = await canAccessPrivateUpload(req, record);
      if (!allowed) {
        return sendApi(req, res, 403, null, "Not authorized to remove this file.");
      }

      await deletePrivateFile(record.storageKey);
      await deletePrivateUploadRecord(record.uploadRef);
      return sendApi(req, res, 200, { deleted: true, uploadRef: record.uploadRef });
    } catch {
      return sendApi(req, res, 500, null, "Could not remove file.");
    }
  }
);

// ============================================================================
// TASK 3 — DURABLE SMTP QUEUE, 16 TEMPLATES, VERIFY & TEST ROUTES
// ============================================================================

startEmailQueueWorker();

v1ServiceCentreRouter.get(
  "/admin/service-centre/email-templates",
  requireAdminOrStaff,
  (req: AuthRequest, res: Response) => {
    const list = LIFECYCLE_EMAIL_EVENTS.map((key) => {
      const meta = LIFECYCLE_EMAIL_TEMPLATES[key];
      const preview = renderLifecycleEmail(key, {
        referenceCode: "SRQ-PREVIEW-01",
        serviceTitle: "Pantry Solutions",
        recipientName: "Customer",
        statusLabel: "UNDER_REVIEW",
        actionUrl: "/services/status/SRQ-PREVIEW-01",
        details: [
          { label: "Layout", value: "L-Shape" },
          { label: "Countertop", value: "Quartz" },
        ],
      });
      return { ...meta, previewSubject: preview.subject, previewHtml: preview.html };
    });
    return sendApi(req, res, 200, list);
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/email-queue",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const snapshot = await listEmailQueueSnapshot();
    return sendApi(req, res, 200, snapshot);
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/email-queue/process",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const stats = await processEmailQueue(20);
    return sendApi(req, res, 200, stats);
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/email-queue/:id/retry",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const job = await retryEmailJob(String(req.params.id || ""));
    if (!job) return sendApi(req, res, 404, null, "Email job not found.");
    return sendApi(req, res, 200, job);
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/email-verify",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const result = await verifySmtpConnection();
    return sendApi(req, res, result.ok ? 200 : 400, result, result.ok ? null : result.message);
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/email-test",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const to = typeof req.body?.to === "string" ? req.body.to : req.user?.email || "";
    const result = await sendSmtpTestEmail(to);
    return sendApi(req, res, result.ok ? 200 : 400, result, result.ok ? null : result.message);
  }
);

// ============================================================================
// TASK 4 — NO-CODE ADMIN FORM BUILDER & LIFECYCLE MESSAGING CONSOLE
// ============================================================================

v1ServiceCentreRouter.get(
  "/admin/service-centre/forms",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const services = await listServiceDefinitions();
      const summaries = await listAdminFormSummaries(services);
      return sendApi(req, res, 200, summaries);
    } catch {
      return sendApi(req, res, 500, null, "Unable to load form definitions.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/forms/:slug",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const slug = String(req.params.slug || "").trim().toLowerCase();
      const service = await getServiceDefinitionBySlug(slug);
      if (!service) return sendApi(req, res, 404, null, "Service not found.");
      const detail = await getAdminFormDetail(service);
      return sendApi(req, res, 200, detail);
    } catch {
      return sendApi(req, res, 500, null, "Unable to load form detail.");
    }
  }
);

v1ServiceCentreRouter.put(
  "/admin/service-centre/forms/:slug/draft",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    const parsed = saveFormDraftSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const slug = String(req.params.slug || "").trim().toLowerCase();
      const service = await getServiceDefinitionBySlug(slug);
      if (!service) return sendApi(req, res, 404, null, "Service not found.");
      const saved = await saveFormDraftRecord(
        service,
        parsed.data,
        req.user?.email || "admin"
      );
      await recordServiceAuditEvent({
        entityType: "FORM_DEFINITION",
        entityId: slug,
        action: "FORM_DRAFT_SAVED",
        actorUserId: req.user?.userId ?? null,
        actorEmail: req.user?.email || "admin",
        actorRole: req.user?.role || "admin",
        summary: `Saved draft v${saved.versionNo} for ${service.title} (${saved.fieldCount} fields).`,
      });
      return sendApi(req, res, 200, saved);
    } catch {
      return sendApi(req, res, 500, null, "Unable to save form draft.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/forms/:slug/publish",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const slug = String(req.params.slug || "").trim().toLowerCase();
      const service = await getServiceDefinitionBySlug(slug);
      if (!service) return sendApi(req, res, 404, null, "Service not found.");

      let draftPayload = undefined;
      if (req.body && Array.isArray(req.body.stages)) {
        const parsed = saveFormDraftSchema.safeParse(req.body);
        if (!parsed.success) {
          return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
        }
        draftPayload = parsed.data;
      }

      const published = await publishFormVersionRecord(
        service,
        req.user?.email || "admin",
        draftPayload
      );
      await recordServiceAuditEvent({
        entityType: "FORM_DEFINITION",
        entityId: slug,
        action: "FORM_VERSION_PUBLISHED",
        actorUserId: req.user?.userId ?? null,
        actorEmail: req.user?.email || "admin",
        actorRole: req.user?.role || "admin",
        summary: `Published v${published.versionNo} of ${service.title} (${published.stageCount} stages, ${published.fieldCount} fields).`,
      });
      return sendApi(req, res, 200, published);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to publish form version.";
      return sendApi(req, res, 400, null, msg);
    }
  }
);

v1ServiceCentreRouter.post(
  "/admin/service-centre/forms/:slug/versions/:versionId/restore",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const slug = String(req.params.slug || "").trim().toLowerCase();
      const versionId = Number(req.params.versionId);
      if (!Number.isInteger(versionId) || versionId <= 0) {
        return sendApi(req, res, 400, null, "Invalid version ID.");
      }
      const service = await getServiceDefinitionBySlug(slug);
      if (!service) return sendApi(req, res, 404, null, "Service not found.");
      const restored = await restoreFormVersionToDraft(
        service,
        versionId,
        req.user?.email || "admin"
      );
      if (!restored) return sendApi(req, res, 404, null, "Form version not found.");
      await recordServiceAuditEvent({
        entityType: "FORM_DEFINITION",
        entityId: slug,
        action: "FORM_VERSION_RESTORED_TO_DRAFT",
        actorUserId: req.user?.userId ?? null,
        actorEmail: req.user?.email || "admin",
        actorRole: req.user?.role || "admin",
        summary: `Cloned historical version #${versionId} into draft v${restored.versionNo} for ${service.title}.`,
      });
      return sendApi(req, res, 200, restored);
    } catch {
      return sendApi(req, res, 500, null, "Unable to restore form version.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/admin/service-centre/messages/inbox",
  requireAdminOrStaff,
  async (req: AuthRequest, res: Response) => {
    try {
      const requests = await listAllServiceRequestsAdmin();
      const threads = listMessageInboxThreads(requests);
      return sendApi(req, res, 200, threads);
    } catch {
      return sendApi(req, res, 500, null, "Unable to load message inbox.");
    }
  }
);

v1ServiceCentreRouter.get(
  "/requests/:id/messages",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) return sendApi(req, res, 404, null, "Request not found.");
      const isOperator = Boolean(req.user && isOperatorRole(req.user.role));
      const allowed = await canAccessRequest(req, internal);
      if (!allowed) {
        return sendApi(req, res, 403, null, "Sign in or provide your resume code to view messages.");
      }
      // Strict server-side rule: INTERNAL notes are never exposed to non-operator callers
      const messages = listRequestMessagesRecord(internal.id, {
        includeInternal: isOperator,
      });
      return sendApi(req, res, 200, messages);
    } catch {
      return sendApi(req, res, 500, null, "Unable to load messages.");
    }
  }
);

v1ServiceCentreRouter.post(
  "/requests/:id/messages",
  optionalAuth,
  async (req: AuthRequest, res: Response) => {
    const parsed = postRequestMessageSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendApi(req, res, 400, null, firstZodError(parsed.error.issues));
    }
    try {
      const internal = await getServiceRequestInternalByIdOrRef(String(req.params.id));
      if (!internal) return sendApi(req, res, 404, null, "Request not found.");
      const isOperator = Boolean(req.user && isOperatorRole(req.user.role));
      const allowed = await canAccessRequest(req, internal);
      if (!allowed) {
        return sendApi(req, res, 403, null, "Sign in or provide your resume code to send a message.");
      }

      // Non-operators can strictly only send CUSTOMER-visible replies
      const visibility = isOperator ? parsed.data.visibility : "CUSTOMER";
      const senderRole = isOperator ? "STAFF" : "CUSTOMER";
      const senderName = isOperator
        ? req.user?.name || req.user?.email || "Service Team"
        : req.user?.name || internal.contactName || "Customer";
      const senderEmail = isOperator
        ? req.user?.email || ""
        : req.user?.email || internal.contactEmail || "";

      let queuedEmailEventKey: string | null = null;
      let queuedEmailJobId: string | null = null;

      if (isOperator && visibility === "CUSTOMER" && parsed.data.sendEmail) {
        const requestedKey = String(parsed.data.emailEventKey || "ADDITIONAL_INFO_REQUEST");
        const safeEventKey = (LIFECYCLE_EMAIL_EVENTS as readonly string[]).includes(requestedKey)
          ? (requestedKey as (typeof LIFECYCLE_EMAIL_EVENTS)[number])
          : "ADDITIONAL_INFO_REQUEST";

        const job = await enqueueLifecycleEmail({
          eventKey: safeEventKey,
          toEmail: internal.contactEmail,
          toName: internal.contactName,
          idempotencyKey: `msg-${internal.referenceCode}-${Date.now()}`,
          payload: {
            referenceCode: internal.referenceCode,
            serviceTitle: internal.serviceTitle,
            recipientName: internal.contactName,
            statusLabel: internal.status,
            note: parsed.data.body,
            actionUrl: `/services/status/${encodeURIComponent(internal.referenceCode)}`,
          },
        }).catch(() => null);

        queuedEmailEventKey = safeEventKey;
        queuedEmailJobId = job?.id ?? null;
      }

      const saved = createRequestMessageRecord({
        requestId: internal.id,
        referenceCode: internal.referenceCode,
        visibility,
        senderRole,
        senderName,
        senderEmail,
        body: parsed.data.body,
        emailEventKey: queuedEmailEventKey,
        emailJobId: queuedEmailJobId,
      });

      await recordServiceAuditEvent({
        entityType: "SERVICE_REQUEST",
        entityId: internal.referenceCode,
        action:
          visibility === "INTERNAL"
            ? "INTERNAL_NOTE_ADDED"
            : isOperator
            ? "CUSTOMER_MESSAGE_SENT"
            : "CUSTOMER_REPLY_POSTED",
        actorUserId: req.user?.userId ?? null,
        actorEmail: senderEmail,
        actorRole: req.user?.role || "guest",
        summary:
          visibility === "INTERNAL"
            ? `Internal note added on ${internal.referenceCode}.`
            : `${senderRole === "STAFF" ? "Staff update" : "Customer reply"} posted on ${internal.referenceCode}${
                queuedEmailEventKey ? ` (email queued: ${queuedEmailEventKey})` : ""
              }.`,
      });

      return sendApi(req, res, 201, saved);
    } catch {
      return sendApi(req, res, 500, null, "Unable to send message.");
    }
  }
);



