import {
  getApprovalRule,
  createApprovalRequest,
  type ApprovalRequest,
} from "../db/enterpriseRepositories.ts";
import type { ApprovalActionType } from "../../shared/enterpriseFoundationHelpers.ts";

export interface GateEvaluationResult {
  requiresSecondaryApproval: boolean;
  approvalRequest?: ApprovalRequest;
  message?: string;
}

/**
 * Evaluates whether a proposed administrative action requires secondary four-eyes approval
 */
export async function evaluateAndGateAction(params: {
  actionType: ApprovalActionType;
  title: string;
  amount?: number;
  requesterUserId: number;
  requesterEmail: string;
  payload: Record<string, unknown>;
  businessReason: string;
  targetEntityId: string;
  targetEntityType: string;
}): Promise<GateEvaluationResult> {
  const rule = await getApprovalRule(params.actionType);
  if (!rule || !rule.isActive) {
    // No active rule gating this action -> allowed to proceed directly
    return { requiresSecondaryApproval: false };
  }

  const effectiveAmount = params.amount || 0;
  // If threshold is 0, any attempt requires approval. Otherwise, amount >= thresholdAmount requires approval.
  const isAboveThreshold = rule.thresholdAmount === 0 || effectiveAmount >= rule.thresholdAmount;

  if (!isAboveThreshold) {
    return { requiresSecondaryApproval: false };
  }

  // Create approval request in pending queue
  const request = await createApprovalRequest({
    actionType: params.actionType,
    title: params.title,
    requestedByUserId: params.requesterUserId,
    requestedByEmail: params.requesterEmail,
    thresholdAmount: rule.thresholdAmount,
    payload: params.payload,
    businessReason: params.businessReason,
    targetEntityId: params.targetEntityId,
    targetEntityType: params.targetEntityType,
    autoExpireHours: rule.autoExpireHours,
  });

  return {
    requiresSecondaryApproval: true,
    approvalRequest: request,
    message: `Action requires secondary approval under policy rule "${rule.title}". Request ${request.requestNumber} logged for review.`,
  };
}
