import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiToggleLeft,
  FiToggleRight,
  FiRefreshCw,
  FiArchive,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import { authFetch } from "../../utils/adminPortalHelpers";
import { Badge, Button, Card, DataTable, Modal } from "../../components/designSystem";
import { formatLkr, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import type {
  BusinessModel,
  FeatureFlag,
  ConfigurationVersion,
  RoleItem,
} from "../../../../shared/enterpriseFoundationHelpers";

export default function AdminGovernance() {
  const { message } = AntdApp.useApp();
  const [activeTab, setActiveTab] = useState<"models" | "flags" | "roles" | "versions">("models");
  const [businessModels, setBusinessModels] = useState<BusinessModel[]>([]);
  const [featureFlags, setFeatureFlags] = useState<FeatureFlag[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [versions, setVersions] = useState<ConfigurationVersion[]>([]);
  const [loading, setLoading] = useState(false);

  // Snapshot version modal
  const [snapshotModalOpen, setSnapshotModalOpen] = useState(false);
  const [changeSummary, setChangeSummary] = useState("");
  const [savingSnapshot, setSavingSnapshot] = useState(false);

  const fetchGovernanceData = useCallback(async () => {
    try {
      setLoading(true);
      const [modelsRes, flagsRes, rolesRes, versionsRes] = await Promise.all([
        authFetch("/api/v1/governance/business-models"),
        authFetch("/api/v1/governance/feature-flags"),
        authFetch("/api/v1/permissions/roles"),
        authFetch("/api/v1/governance/versions"),
      ]);

      if (modelsRes.ok) setBusinessModels((await modelsRes.json()).data || []);
      if (flagsRes.ok) setFeatureFlags((await flagsRes.json()).data || []);
      if (rolesRes.ok) setRoles((await rolesRes.json()).data || []);
      if (versionsRes.ok) setVersions((await versionsRes.json()).data || []);
    } catch {
      message.error("Failed to load governance configuration");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void fetchGovernanceData();
  }, [fetchGovernanceData]);

  const toggleBusinessModel = async (model: BusinessModel) => {
    try {
      const nextActive = !model.isActive;
      const res = await authFetch(`/api/v1/governance/business-models/${model.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) {
        message.error(data.message || "Failed to update business model");
        return;
      }
      message.success(`Business model "${model.name}" is now ${nextActive ? "Active" : "Inactive"}`);
      setBusinessModels((prev) =>
        prev.map((m) => (m.id === model.id ? { ...m, isActive: nextActive } : m))
      );
    } catch {
      message.error("Error updating business model state");
    }
  };

  const toggleFeatureFlag = async (flag: FeatureFlag) => {
    try {
      const nextEnabled = !flag.isEnabled;
      const res = await authFetch(`/api/v1/governance/feature-flags/${flag.key}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled: nextEnabled }),
      });
      const data = await res.json();
      if (!res.ok) {
        message.error(data.message || "Failed to toggle feature flag");
        return;
      }
      message.success(`Feature flag "${flag.name}" set to ${nextEnabled ? "Enabled" : "Disabled"}`);
      setFeatureFlags((prev) =>
        prev.map((f) => (f.key === flag.key ? { ...f, isEnabled: nextEnabled } : f))
      );
    } catch {
      message.error("Error toggling feature flag");
    }
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changeSummary.trim()) return;
    try {
      setSavingSnapshot(true);
      const res = await authFetch("/api/v1/governance/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          changeSummary,
          snapshot: {
            activeModels: businessModels.filter((m) => m.isActive).map((m) => m.code),
            activeFlags: featureFlags.filter((f) => f.isEnabled).map((f) => f.key),
            timestamp: new Date().toISOString(),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        message.error(data.message || "Failed to create snapshot");
        return;
      }
      message.success("Configuration snapshot version created successfully");
      setSnapshotModalOpen(false);
      setChangeSummary("");
      fetchGovernanceData();
    } catch {
      message.error("Network error while creating configuration snapshot");
    } finally {
      setSavingSnapshot(false);
    }
  };

  const activeModelsCount = businessModels.filter((m) => m.isActive).length;
  const activeFlagsCount = featureFlags.filter((f) => f.isEnabled).length;

  return (
    <AdminPortalShell
      sectionTitle="Business Configuration Engine"
      sectionSubtitle="Phase 002: Dynamic business models, feature flags & Phase 005 RBAC matrix without redeployment"
      actions={[
        {
          label: "New Version Snapshot",
          icon: <FiArchive className="w-3.5 h-3.5" />,
          onClick: () => setSnapshotModalOpen(true),
        },
        {
          label: "Refresh",
          icon: <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />,
          onClick: fetchGovernanceData,
        },
      ]}
    >
      <div className="flex flex-col gap-6">
        {/* KPI Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-teal-200 bg-teal-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Active Business Models</p>
              <p className="text-2xl font-extrabold text-teal-800 mt-1">
                {activeModelsCount} / {businessModels.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Configured at runtime</p>
            </div>
          </Card>

          <Card className="border-sky-200 bg-sky-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Feature Flags</p>
              <p className="text-2xl font-extrabold text-sky-800 mt-1">
                {activeFlagsCount} / {featureFlags.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Live toggle without restart</p>
            </div>
          </Card>

          <Card className="border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Configured Roles</p>
              <p className="text-2xl font-extrabold text-slate-800 mt-1">{roles.length}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">RBAC security profiles</p>
            </div>
          </Card>

          <Card className="border-purple-200 bg-purple-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Version History</p>
              <p className="text-2xl font-extrabold text-purple-800 mt-1">{versions.length}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">Audit-tracked releases</p>
            </div>
          </Card>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab("models")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === "models"
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            Business Models (13 Modes)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("flags")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === "flags"
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            Feature Flags
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("roles")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === "roles"
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            Permissions & Roles Matrix
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("versions")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
              activeTab === "versions"
                ? "bg-slate-800 text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            }`}
          >
            Version Snapshots
          </button>
        </div>

        {/* TAB 1: BUSINESS MODELS */}
        {activeTab === "models" && (
          <Card
            title="Operational Business Models (Phase 002)"
            subtitle="Toggle and configure sales channels, deposit rules, and secondary approval gates"
          >
            <DataTable<BusinessModel>
              data={businessModels}
              keyExtractor={(m) => m.id}
              columns={[
                {
                  key: "name",
                  header: "Business Model",
                  render: (m) => (
                    <div>
                      <span className="font-semibold text-slate-900">{m.name}</span>
                      <div className="text-[11px] text-slate-500 mt-0.5">{m.description}</div>
                      <span className="font-mono text-[10px] text-slate-400">{m.code}</span>
                    </div>
                  ),
                },
                {
                  key: "category",
                  header: "Domain",
                  render: (m) => <Badge tone="brand">{m.category}</Badge>,
                },
                {
                  key: "minOrderValue",
                  header: "Min Order",
                  render: (m) => (
                    <span className="font-medium text-slate-800">
                      {m.minOrderValue > 0
                        ? formatLkr(Math.round(m.minOrderValue * LKR_RATE_PER_USD))
                        : "None"}
                    </span>
                  ),
                },
                {
                  key: "requiresSecondaryApproval",
                  header: "Secondary Approval",
                  render: (m) => (
                    <Badge tone={m.requiresSecondaryApproval ? "warning" : "neutral"} dot>
                      {m.requiresSecondaryApproval
                        ? `Threshold ${formatLkr(Math.round(m.approvalThreshold * LKR_RATE_PER_USD))}`
                        : "Standard"}
                    </Badge>
                  ),
                },
                {
                  key: "isActive",
                  header: "Active State",
                  align: "right",
                  render: (m) => (
                    <button
                      type="button"
                      onClick={() => toggleBusinessModel(m)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        m.isActive
                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {m.isActive ? <FiToggleRight className="w-4 h-4 text-emerald-600" /> : <FiToggleLeft className="w-4 h-4" />}
                      <span>{m.isActive ? "ACTIVE" : "INACTIVE"}</span>
                    </button>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 2: FEATURE FLAGS */}
        {activeTab === "flags" && (
          <Card
            title="Feature Flags & Gradual Rollouts"
            subtitle="Enable new capabilities selectively without service interruption"
          >
            <DataTable<FeatureFlag>
              data={featureFlags}
              keyExtractor={(f) => f.key}
              columns={[
                {
                  key: "name",
                  header: "Feature Flag",
                  render: (f) => (
                    <div>
                      <span className="font-semibold text-slate-900">{f.name}</span>
                      <div className="text-[11px] text-slate-500 mt-0.5">{f.description}</div>
                      <span className="font-mono text-[10px] text-slate-400">{f.key}</span>
                    </div>
                  ),
                },
                {
                  key: "rolloutPercentage",
                  header: "Rollout Scope",
                  render: (f) => (
                    <div className="text-xs">
                      <span className="font-semibold text-slate-800">{f.rolloutPercentage}%</span>
                      <span className="text-slate-400 ml-1">of traffic</span>
                    </div>
                  ),
                },
                {
                  key: "targetRoles",
                  header: "Target Roles",
                  render: (f) => (
                    <div className="flex gap-1 flex-wrap">
                      {f.targetRoles.length > 0 ? (
                        f.targetRoles.map((r) => (
                          <Badge key={r} size="sm" tone="neutral">
                            {r}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-slate-400 text-xs">All Users</span>
                      )}
                    </div>
                  ),
                },
                {
                  key: "isEnabled",
                  header: "Status",
                  align: "right",
                  render: (f) => (
                    <button
                      type="button"
                      onClick={() => toggleFeatureFlag(f)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        f.isEnabled
                          ? "bg-sky-100 text-sky-800 hover:bg-sky-200"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {f.isEnabled ? <FiToggleRight className="w-4 h-4 text-sky-600" /> : <FiToggleLeft className="w-4 h-4" />}
                      <span>{f.isEnabled ? "ENABLED" : "DISABLED"}</span>
                    </button>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 3: ROLES & PERMISSIONS */}
        {activeTab === "roles" && (
          <Card
            title="Advanced Permission Architecture (Phase 005)"
            subtitle="Verb-level security controls (View, Create, Update, Archive, Approve, Reject, Override)"
          >
            <div className="flex flex-col gap-4">
              {roles.map((role) => (
                <div key={role.id} className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-sm">{role.name}</span>
                        <Badge tone={role.priority >= 80 ? "danger" : role.priority >= 40 ? "brand" : "neutral"}>
                          Level {role.priority}
                        </Badge>
                        {role.isSystem && (
                          <span className="text-[10px] font-mono uppercase bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                            System Role
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{role.description}</p>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <p className="text-[11px] font-semibold uppercase text-slate-400 mb-1.5">
                      Assigned Capabilities & Verbs:
                    </p>
                    <div className="flex gap-1.5 flex-wrap">
                      {role.permissions.map((p) => (
                        <span
                          key={p}
                          className="px-2 py-0.5 bg-slate-100 text-slate-700 font-mono text-[11px] rounded border border-slate-200"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* TAB 4: VERSION SNAPSHOTS */}
        {activeTab === "versions" && (
          <Card
            title="Configuration Versions & Change History"
            subtitle="Immutable snapshot log supporting zero-downtime rollbacks"
          >
            <DataTable<ConfigurationVersion>
              data={versions}
              keyExtractor={(v) => v.id}
              columns={[
                {
                  key: "versionNumber",
                  header: "Version",
                  render: (v) => <span className="font-mono font-bold text-slate-900">{v.versionNumber}</span>,
                },
                {
                  key: "changeSummary",
                  header: "Change Description",
                  render: (v) => (
                    <div>
                      <p className="font-medium text-slate-800">{v.changeSummary}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Author: {v.authorEmail}</p>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "State",
                  render: (v) => (
                    <Badge tone={v.status === "ACTIVE" ? "success" : "neutral"} dot>
                      {v.status}
                    </Badge>
                  ),
                },
                {
                  key: "createdAt",
                  header: "Created At",
                  align: "right",
                  render: (v) => <span className="text-slate-500 text-xs">{new Date(v.createdAt).toLocaleString()}</span>,
                },
              ]}
            />
          </Card>
        )}
      </div>

      {/* Snapshot Modal */}
      <Modal
        open={snapshotModalOpen}
        onClose={() => setSnapshotModalOpen(false)}
        title="Create Configuration Snapshot Version"
        subtitle="Record the state of all business models and flags into an audit version"
        footer={
          <>
            <Button variant="outline" onClick={() => setSnapshotModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={savingSnapshot} onClick={handleCreateSnapshot}>
              Save Snapshot
            </Button>
          </>
        }
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Change Summary & Notes
          </label>
          <textarea
            rows={3}
            value={changeSummary}
            onChange={(e) => setChangeSummary(e.target.value)}
            placeholder="e.g., Activated Preorder Architectural manufacturing and enabled Net-30 Trade Checkout..."
            className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white focus:ring-2 focus:ring-teal-500/20"
            required
          />
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
