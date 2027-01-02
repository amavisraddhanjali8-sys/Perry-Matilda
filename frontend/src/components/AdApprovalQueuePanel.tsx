import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Input, Modal, Popconfirm, Spin, Tag, message } from "antd";
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DeleteOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import { isAdminPublisherRole } from "../../../shared/roleHelpers";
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
  PENDING_APPROVAL: { color: "gold", label: "Pending" },
  APPROVED: { color: "green", label: "Approved" },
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
      // Quiet fallback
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
      msgApi.success(res.data?.message || "Approved");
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
      msgApi.error(serverMsg || "Failed");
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
        { comment: rejectComment.trim() || "Rejected" }
      );
      msgApi.warning(res.data?.message || "Rejected");
      setRejectTarget(null);
      setRejectComment("");
      window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
      await fetchApprovals();
    } catch (err: unknown) {
      const serverMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      msgApi.error(serverMsg || "Failed");
    } finally {
      setActingId(null);
    }
  };

  const handleWithdraw = async (submission: AdApprovalSubmission) => {
    try {
      setActingId(submission.id);
      await AxiosConfig.delete(`/api/ad-approvals/${encodeURIComponent(submission.id)}`);
      msgApi.info("Withdrawn");
      window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
      await fetchApprovals();
    } catch (err: unknown) {
      const serverMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      msgApi.error(serverMsg || "Failed");
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="bg-white rounded-none border border-neutral-200 overflow-hidden">
      {msgContextHolder}

      {/* Minimal Header Row */}
      <div className="px-4 py-2.5 border-b border-neutral-200 bg-neutral-50 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h3 className="text-xs font-extrabold uppercase tracking-[0.08em] text-neutral-900 m-0">
            Approvals
          </h3>
          <Tag color={isAdmin ? "green" : "gold"} className="m-0 text-[10px] font-bold">
            {isAdmin ? "Direct Publish" : "Approval Queue"}
          </Tag>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode("pending")}
            className={`no-btn-fx px-2.5 py-1 rounded-none text-[11px] font-bold uppercase tracking-[0.05em] cursor-pointer border transition-colors ${
              viewMode === "pending"
                ? "bg-neutral-950 text-white border-neutral-950"
                : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900"
            }`}
          >
            Pending ({pendingItems.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("all")}
            className={`no-btn-fx px-2.5 py-1 rounded-none text-[11px] font-bold uppercase tracking-[0.05em] cursor-pointer border transition-colors ${
              viewMode === "all"
                ? "bg-neutral-950 text-white border-neutral-950"
                : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900"
            }`}
          >
            History ({items.length})
          </button>
          <Button
            size="small"
            icon={<ReloadOutlined />}
            onClick={() => void fetchApprovals()}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Queue List */}
      <div className={compact ? "p-3" : "p-4"}>
        {loading ? (
          <div className="py-4 flex justify-center">
            <Spin size="small" />
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="border border-dashed border-neutral-200 bg-neutral-50 py-3 px-4 text-center text-xs text-neutral-500">
            {viewMode === "pending" ? "No pending items" : "No history"}
          </div>
        ) : (
          <div className="space-y-2">
            {displayedItems.map((sub) => {
              const statusMeta = STATUS_TAG_META[sub.status];
              const canWithdraw =
                sub.status === "PENDING_APPROVAL" &&
                (isAdmin ||
                  sub.submittedByEmail.toLowerCase() === (user?.email || "").toLowerCase());
              return (
                <div
                  key={sub.id}
                  className={`rounded-none border p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 ${
                    sub.status === "PENDING_APPROVAL"
                      ? "border-amber-300 bg-amber-50/30"
                      : "border-neutral-200 bg-white"
                  }`}
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-neutral-700">
                        {sub.submissionNumber}
                      </span>
                      <Tag color="blue" className="m-0 text-[10px] font-semibold">
                        {formatSubmissionTypeLabel(sub.type)}
                      </Tag>
                      <Tag color={statusMeta.color} className="m-0 text-[10px] font-semibold">
                        {statusMeta.label}
                      </Tag>
                    </div>
                    <div className="text-xs font-bold text-neutral-900 truncate">
                      {sub.title}
                    </div>
                    <div className="text-[11px] text-neutral-500 flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>{sub.submittedByName}</span>
                      <span>{new Date(sub.submittedAt).toLocaleDateString()}</span>
                      {sub.reviewedByEmail && <span>{sub.reviewedByEmail}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
                          Approve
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
                        title="Withdraw?"
                        okText="Yes"
                        cancelText="No"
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
        title="Reject"
        okText="Reject"
        okButtonProps={{ danger: true, loading: actingId === rejectTarget?.id }}
        onOk={() => void handleConfirmReject()}
        onCancel={() => setRejectTarget(null)}
      >
        <div className="space-y-2 pt-2">
          <label className="text-xs font-bold text-neutral-700 block">
            Reason
          </label>
          <Input.TextArea
            rows={3}
            value={rejectComment}
            onChange={(e) => setRejectComment(e.target.value)}
            placeholder="Reason"
          />
        </div>
      </Modal>
    </div>
  );
}
