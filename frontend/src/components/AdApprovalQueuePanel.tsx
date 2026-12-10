import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Input, Modal, Popconfirm, Spin, Tag, message } from "antd";
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { formatRoleLabel, isAdminPublisherRole } from "../../../shared/roleHelpers";
import {
  formatSubmissionTypeLabel,
  type AdApprovalSubmission,
} from "../../../shared/adApprovalHelpers";
import { TOP_RIBBON_UPDATED_EVENT } from "./furnish/TopPromoRibbon";
import { PAGE_ADS_UPDATED_EVENT } from "./PageAdBannerSlideshow";
import { PROMO_CARDS_UPDATED_EVENT } from "../../../shared/promoHelpers";

export const AD_APPROVALS_UPDATED_EVENT = "perry-ad-approvals-updated";

interface AdApprovalQueuePanelProps {
  onApproved?: (submission: AdApprovalSubmission) => void;
  compact?: boolean;
}

const STATUS_TAG_META: Record<
  AdApprovalSubmission["status"],
  { color: string; label: string }
> = {
  PENDING_APPROVAL: { color: "gold", label: "Pending Admin Approval" },
  APPROVED: { color: "green", label: "Approved & Live" },
  REJECTED: { color: "red", label: "Rejected" },
  WITHDRAWN: { color: "default", label: "Withdrawn" },
};

export default function AdApprovalQueuePanel({
  onApproved,
  compact = false,
}: AdApprovalQueuePanelProps) {
  const { user } = useAuth();
  const isAdmin = isAdminPublisherRole(user?.role);
  const [msgApi, msgContextHolder] = message.useMessage();

  const [items, setItems] = useState<AdApprovalSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"pending" | "all">("pending");
  const [actingId, setActingId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<AdApprovalSubmission | null>(null);
  const [rejectComment, setRejectComment] = useState("");

  const fetchApprovals = useCallback(async () => {
    try {
      setLoading(true);
      const res = await AxiosConfig.get<{ data?: AdApprovalSubmission[] }>("/api/ad-approvals", {
        headers: { "x-no-cache": "true" },
      });
      setItems(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      // Quiet fallback when offline or unauthenticated
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchApprovals();
    const handleRefresh = () => {
      void fetchApprovals();
    };
    window.addEventListener(AD_APPROVALS_UPDATED_EVENT, handleRefresh);
    return () => {
      window.removeEventListener(AD_APPROVALS_UPDATED_EVENT, handleRefresh);
    };
  }, [fetchApprovals]);

  const pendingItems = useMemo(
    () => items.filter((item) => item.status === "PENDING_APPROVAL"),
    [items]
  );

  const displayedItems = useMemo(
    () => (viewMode === "pending" ? pendingItems : items.slice(0, 25)),
    [viewMode, pendingItems, items]
  );

  const handleApprove = async (submission: AdApprovalSubmission) => {
    try {
      setActingId(submission.id);
      const res = await AxiosConfig.post<{
        message?: string;
        data?: AdApprovalSubmission;
        appliedData?: {
          topRibbon?: unknown;
          page?: unknown;
          pages?: unknown;
        };
      }>(`/api/ad-approvals/${encodeURIComponent(submission.id)}/approve`, {});
      msgApi.success(res.data?.message || `"${submission.title}" approved and published live.`);
      if (submission.type === "TOP_RIBBON_UPDATE") {
        window.dispatchEvent(
          new CustomEvent(TOP_RIBBON_UPDATED_EVENT, {
            detail: res.data?.appliedData?.topRibbon,
          })
        );
      } else if (submission.type === "PAGE_ADS_UPDATE") {
        window.dispatchEvent(
          new CustomEvent(PAGE_ADS_UPDATED_EVENT, {
            detail: {
              pageKey: submission.targetKey,
              page: res.data?.appliedData?.page,
              pages: res.data?.appliedData?.pages,
            },
          })
        );
      } else if (
        submission.type === "PROMO_CARD_CREATE" ||
        submission.type === "PROMO_CARD_UPDATE" ||
        submission.type === "PROMO_CARD_DELETE"
      ) {
        window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
      }
      window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
      onApproved?.(res.data?.data || submission);
      await fetchApprovals();
    } catch (err: unknown) {
      const serverMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      msgApi.error(serverMsg || "Could not approve submission.");
    } finally {
      setActingId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    try {
      setActingId(rejectTarget.id);
      const res = await AxiosConfig.post<{ message?: string }>(
        `/api/ad-approvals/${encodeURIComponent(rejectTarget.id)}/reject`,
        { comment: rejectComment.trim() || "Rejected during Administrator review." }
      );
      msgApi.warning(res.data?.message || "Submission rejected.");
      setRejectTarget(null);
      setRejectComment("");
      window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
      await fetchApprovals();
    } catch (err: unknown) {
      const serverMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      msgApi.error(serverMsg || "Failed to reject submission.");
    } finally {
      setActingId(null);
    }
  };

  const handleWithdraw = async (submission: AdApprovalSubmission) => {
    try {
      setActingId(submission.id);
      await AxiosConfig.delete(`/api/ad-approvals/${encodeURIComponent(submission.id)}`);
      msgApi.info("Pending submission withdrawn.");
      window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
      await fetchApprovals();
    } catch (err: unknown) {
      const serverMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      msgApi.error(serverMsg || "Could not withdraw submission.");
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
      {msgContextHolder}

      {/* Role Publishing Mode Banner */}
      <div
        className={`px-4 sm:px-5 py-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isAdmin
            ? "bg-emerald-50/70 border-emerald-200/80"
            : "bg-amber-50/80 border-amber-200/80"
        }`}
      >
        <div className="flex items-start sm:items-center gap-2.5">
          {isAdmin ? (
            <SafetyCertificateOutlined className="text-emerald-700 text-base mt-0.5 sm:mt-0 shrink-0" />
          ) : (
            <ClockCircleOutlined className="text-amber-700 text-base mt-0.5 sm:mt-0 shrink-0" />
          )}
          <div>
            <div className="text-xs font-bold text-slate-900">
              {isAdmin
                ? "Administrator Direct Publish & Approval Authority"
                : `${formatRoleLabel(user?.role)} Mode — Admin Approval Required`}
            </div>
            <p className="text-[11px] text-slate-600 m-0">
              {isAdmin
                ? "Changes you publish go live immediately. Pending promo cards, banners, page ads, and ribbon edits from Advertising & Product Management appear below for your approval."
                : "Promotional cards, voucher codes, banners, and ribbon edits you submit are queued for Administrator approval and go live on storefront & checkout once approved."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Tag color={pendingItems.length > 0 ? "gold" : "green"} className="m-0 font-semibold">
            {pendingItems.length} Pending
          </Tag>
          <Button
            size="small"
            icon={<ReloadOutlined />}
            onClick={() => void fetchApprovals()}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter & List */}
      <div className={`p-4 sm:p-5 space-y-3 ${compact ? "py-3" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 m-0">
            Advertisement, Banner & Ribbon Approval Queue
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setViewMode("pending")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer border transition-colors ${
                viewMode === "pending"
                  ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-white"
              }`}
            >
              Pending ({pendingItems.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("all")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer border transition-colors ${
                viewMode === "all"
                  ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-white"
              }`}
            >
              History ({items.length})
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-6 flex justify-center">
            <Spin size="small" />
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 py-5 px-4 text-center text-xs text-slate-500">
            {viewMode === "pending"
              ? "No pending advertisement, banner, or ribbon requests awaiting approval."
              : "No advertisement submission history recorded yet."}
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayedItems.map((sub) => {
              const statusMeta = STATUS_TAG_META[sub.status];
              const canWithdraw =
                sub.status === "PENDING_APPROVAL" &&
                (isAdmin ||
                  sub.submittedByEmail.toLowerCase() === (user?.email || "").toLowerCase());
              return (
                <div
                  key={sub.id}
                  className={`rounded-xl border p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                    sub.status === "PENDING_APPROVAL"
                      ? "border-amber-200 bg-amber-50/35"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-700">
                        {sub.submissionNumber}
                      </span>
                      <Tag color="blue" className="m-0 text-[10px] font-semibold">
                        {formatSubmissionTypeLabel(sub.type)}
                      </Tag>
                      <Tag color={statusMeta.color} className="m-0 text-[10px] font-semibold">
                        {statusMeta.label}
                      </Tag>
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-900">
                      {sub.title}
                    </div>
                    <p className="text-xs text-slate-600 m-0">{sub.summary}</p>
                    {sub.type === "TOP_RIBBON_UPDATE" && sub.payload && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                        {typeof sub.payload.speedSeconds === "number" && (
                          <span className="px-2 py-0.5 rounded bg-sky-50 text-[#0e4b5d] border border-sky-200 font-semibold">
                            Ribbon Speed: {sub.payload.speedSeconds}s loop
                          </span>
                        )}
                        {Array.isArray(sub.payload.items) && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-medium">
                            {sub.payload.items.filter((i: unknown) => Boolean((i as { isActive?: boolean })?.isActive)).length} active / {sub.payload.items.length} total items
                          </span>
                        )}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>
                        Submitted by <strong>{sub.submittedByName}</strong> ({sub.submittedByEmail})
                      </span>
                      <span>{new Date(sub.submittedAt).toLocaleString()}</span>
                      {sub.reviewedByEmail && (
                        <span>
                          Reviewed by <strong>{sub.reviewedByEmail}</strong>
                          {sub.reviewComment ? ` — "${sub.reviewComment}"` : ""}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isAdmin && sub.status === "PENDING_APPROVAL" && (
                      <>
                        <Button
                          type="primary"
                          size="small"
                          icon={<CheckCircleOutlined />}
                          loading={actingId === sub.id}
                          onClick={() => void handleApprove(sub)}
                          style={{ background: "#059669", borderColor: "#059669" }}
                        >
                          Approve & Publish
                        </Button>
                        <Button
                          danger
                          size="small"
                          icon={<CloseCircleOutlined />}
                          loading={actingId === sub.id}
                          onClick={() => {
                            setRejectTarget(sub);
                            setRejectComment("");
                          }}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {canWithdraw && (
                      <Popconfirm
                        title="Withdraw this pending submission?"
                        okText="Withdraw"
                        cancelText="Cancel"
                        onConfirm={() => void handleWithdraw(sub)}
                      >
                        <Button
                          size="small"
                          icon={<DeleteOutlined />}
                          loading={actingId === sub.id}
                        >
                          Withdraw
                        </Button>
                      </Popconfirm>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(rejectTarget)}
        title={`Reject Submission: ${rejectTarget?.title || ""}`}
        okText="Confirm Reject"
        okButtonProps={{ danger: true, loading: actingId === rejectTarget?.id }}
        onOk={() => void handleConfirmReject()}
        onCancel={() => setRejectTarget(null)}
      >
        <div className="space-y-2 pt-2">
          <label className="text-xs font-semibold text-slate-700 block">
            Reason / Feedback for Advertising Manager
          </label>
          <Input.TextArea
            rows={3}
            value={rejectComment}
            onChange={(e) => setRejectComment(e.target.value)}
            placeholder="Explain any copy, pricing, speed, or visual adjustments needed before approval."
          />
        </div>
      </Modal>
    </div>
  );
}
