import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiCheckCircle,
  FiUserCheck,
  FiShield,
  FiExternalLink,
  FiSave,
  FiPlus,
  FiTrash2,
} from "react-icons/fi";
import { useFurniture } from "../Context/useFurniture";
import { useAuth } from "../Context/AuthContext";
import {
  DEFAULT_APPROVAL_SETTINGS,
  type ApprovalDelegationSettings,
} from "../../../shared/productDesignAndBundleHelpers";

export default function ProductDesignApprovalsPanel() {
  const { user } = useAuth();
  const {
    products,
    productDesignConfigs,
    approvalSettings,
    updateApprovalSettings,
    approveProductDesign,
    rejectProductDesign,
    formatPrice,
  } = useFurniture();

  const [settings, setSettings] = useState<ApprovalDelegationSettings>(
    approvalSettings || DEFAULT_APPROVAL_SETTINGS
  );
  const [newAccountEmail, setNewAccountEmail] = useState("");
  const [savingNotice, setSavingNotice] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const pendingDesigns = Object.values(productDesignConfigs).filter(
    (d) => d && d.status === "pending_approval"
  );
  const publishedDesigns = Object.values(productDesignConfigs).filter(
    (d) => d && d.status === "published"
  );

  const handleSaveSettings = async () => {
    const updated: ApprovalDelegationSettings = {
      ...settings,
      updatedAt: new Date().toISOString(),
      updatedBy: user?.email || "Administrator",
    };
    await updateApprovalSettings(updated);
    setSavingNotice("Delegation settings successfully updated & applied!");
    setTimeout(() => setSavingNotice(""), 2800);
  };

  const handleAddAccount = () => {
    const email = newAccountEmail.trim().toLowerCase();
    if (!email || settings.assignedAccounts.includes(email)) return;
    setSettings((prev) => ({
      ...prev,
      assignedAccounts: [...prev.assignedAccounts, email],
    }));
    setNewAccountEmail("");
  };

  const handleRemoveAccount = (email: string) => {
    setSettings((prev) => ({
      ...prev,
      assignedAccounts: prev.assignedAccounts.filter((e) => e !== email),
    }));
  };

  const toggleRole = (role: string) => {
    setSettings((prev) => {
      const exists = prev.allowedRoles.includes(role);
      return {
        ...prev,
        allowedRoles: exists
          ? prev.allowedRoles.filter((r) => r !== role)
          : [...prev.allowedRoles, role],
      };
    });
  };

  const handleApprove = async (productId: string) => {
    await approveProductDesign(productId, user?.email || "Admin");
  };

  const handleReject = async (productId: string) => {
    if (!rejectionReason.trim()) return;
    await rejectProductDesign(productId, rejectionReason.trim());
    setRejectingId(null);
    setRejectionReason("");
  };

  return (
    <div className="space-y-8">
      {/* SECTION 1: APPROVAL DELEGATION SETTINGS (Admin settings to assign relevant account) */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <FiShield className="text-[#0e4b5d] text-lg" />
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Product Design Approval Authority &amp; Delegation Settings
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Configure who has authority to review and approve product page designs and bundle offers before publication.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSaveSettings}
            className="px-4 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
          >
            <FiSave />
            <span>Save Delegation Settings</span>
          </button>
        </div>

        {savingNotice && (
          <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold text-center">
            {savingNotice}
          </div>
        )}

        {/* Mode Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              id: "ADMIN_ONLY" as const,
              title: "Super Admin Only",
              desc: "Only Administrator accounts can review and publish product designs.",
            },
            {
              id: "ASSIGNED_ROLES" as const,
              title: "Designated Operator Roles",
              desc: "Authorize specific roles (e.g. Product Manager, Lead Designer) to approve.",
            },
            {
              id: "ASSIGNED_ACCOUNTS" as const,
              title: "Specific Account List",
              desc: "Explicitly grant approval rights to designated user emails.",
            },
          ].map((mode) => (
            <label
              key={mode.id}
              onClick={() => setSettings((s) => ({ ...s, delegationMode: mode.id }))}
              className={`p-4 rounded-2xl border cursor-pointer transition-all flex flex-col justify-between ${
                settings.delegationMode === mode.id
                  ? "border-[#0e4b5d] bg-cyan-50/50 ring-2 ring-[#0e4b5d]/10"
                  : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="delegationMode"
                    checked={settings.delegationMode === mode.id}
                    onChange={() => setSettings((s) => ({ ...s, delegationMode: mode.id }))}
                    className="accent-[#0e4b5d]"
                  />
                  <strong className="text-xs sm:text-sm font-bold text-slate-900">
                    {mode.title}
                  </strong>
                </div>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">{mode.desc}</p>
              </div>
            </label>
          ))}
        </div>

        {/* Conditional Configuration based on Delegation Mode */}
        {settings.delegationMode === "ASSIGNED_ROLES" && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Select Roles Granted Product Page Approval Authority:
            </h4>
            <div className="flex flex-wrap gap-2.5">
              {[
                { id: "admin", label: "Super Admin (Always Authorized)" },
                { id: "product_manager", label: "Product Manager" },
                { id: "catalogue_manager", label: "Catalogue Manager" },
                { id: "designer", label: "Design Curator / Lead Designer" },
                { id: "staff", label: "Showroom Staff" },
              ].map((role) => {
                const isSelected = settings.allowedRoles.includes(role.id) || role.id === "admin";
                return (
                  <button
                    key={role.id}
                    type="button"
                    disabled={role.id === "admin"}
                    onClick={() => toggleRole(role.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                        : "bg-white text-slate-700 border-slate-200 hover:border-slate-300"
                    } ${role.id === "admin" ? "opacity-90 cursor-not-allowed" : ""}`}
                  >
                    {isSelected ? "✓ " : "+ "}
                    {role.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {settings.delegationMode === "ASSIGNED_ACCOUNTS" && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Assigned Approver Account Emails:
            </h4>
            <div className="flex flex-wrap gap-2 mb-2">
              {settings.assignedAccounts.map((email) => (
                <span
                  key={email}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-800 shadow-2xs"
                >
                  <FiUserCheck className="text-teal-700" />
                  <span>{email}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAccount(email)}
                    className="text-slate-400 hover:text-red-500 cursor-pointer ml-1"
                  >
                    <FiTrash2 />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex gap-2 max-w-md">
              <input
                type="email"
                value={newAccountEmail}
                onChange={(e) => setNewAccountEmail(e.target.value)}
                placeholder="e.g. curator@innovistafabriconix.lk"
                className="flex-1 h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0e4b5d]"
              />
              <button
                type="button"
                onClick={handleAddAccount}
                className="px-4 py-1.5 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <FiPlus />
                <span>Assign Account</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 2: PENDING APPROVAL QUEUE */}
      <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-xs space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-amber-500 animate-pulse" />
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                Pending Product Page Design Submissions ({pendingDesigns.length})
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Designs submitted by designers, vendors, and managers requiring sign-off before going live.
            </p>
          </div>
        </div>

        {pendingDesigns.length === 0 ? (
          <div className="py-12 text-center rounded-2xl bg-slate-50 border border-slate-200/60 space-y-2">
            <FiCheckCircle className="text-3xl text-emerald-600 mx-auto" />
            <p className="text-xs font-bold text-slate-700">
              No product designs awaiting approval. All submitted designs are currently published.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {pendingDesigns.map((design) => {
              const matchedProd = products.find((p) => p.id === design.productId);
              const isRejecting = rejectingId === design.productId;

              return (
                <div
                  key={design.productId}
                  className="p-5 rounded-2xl border border-amber-200/90 bg-amber-50/30 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      {matchedProd && (
                        <img
                          src={matchedProd.image}
                          alt={matchedProd.name}
                          className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                        />
                      )}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-amber-100 text-amber-900">
                            Pending Review
                          </span>
                          <span className="text-xs text-slate-500">
                            Submitted: {new Date(design.submittedAt).toLocaleDateString()}
                          </span>
                        </div>
                        <h4 className="text-base font-extrabold text-slate-900 mt-1">
                          {matchedProd?.name || design.productId}
                        </h4>
                        <p className="text-xs text-slate-600">
                          Designer: <strong className="text-slate-800">{design.designedBy}</strong> (
                          {design.designerRole})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        to={`/product/${design.productId}`}
                        target="_blank"
                        className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-[#0e4b5d] text-xs font-bold inline-flex items-center gap-1.5 no-underline transition-colors"
                      >
                        <FiExternalLink />
                        <span>Preview Page</span>
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleApprove(design.productId)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
                      >
                        <FiCheckCircle />
                        <span>Approve &amp; Publish</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setRejectingId(isRejecting ? null : design.productId)}
                        className="px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                      >
                        Reject...
                      </button>
                    </div>
                  </div>

                  {/* Submission Details Snapshot */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-white rounded-xl border border-slate-200/80 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">
                        Headline &amp; Vibe:
                      </span>
                      <strong className="text-slate-800">{design.heroHeadline || "Standard"}</strong>
                      <span className="text-[10px] text-slate-500 block capitalize">
                        Vibe: {design.themeVibe}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">
                        Promotional Tag:
                      </span>
                      <span className="text-slate-800 font-medium">
                        {design.promotionalRibbon || "None"}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-slate-400 block uppercase">
                        Bundle Deal:
                      </span>
                      {design.bundleOffer?.enabled ? (
                        <div className="text-slate-800 font-semibold">
                          <span>{design.bundleOffer.title}</span> (
                          {formatPrice(design.bundleOffer.bundlePrice)})
                        </div>
                      ) : (
                        <span className="text-slate-400">No bundle configured</span>
                      )}
                    </div>
                  </div>

                  {/* Rejection reason box */}
                  {isRejecting && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                      <label className="text-xs font-bold text-rose-900 block">
                        Rejection Feedback &amp; Revision Guidance:
                      </label>
                      <textarea
                        rows={2}
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Explain required changes to pricing, imagery, or copy..."
                        className="w-full p-2 rounded-lg bg-white border border-rose-300 text-xs text-slate-800"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setRejectingId(null)}
                          className="px-3 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(design.productId)}
                          className="px-4 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirm Rejection
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 3: PUBLISHED DESIGNS REGISTRY */}
      {publishedDesigns.length > 0 && (
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
            Published Live Product Page Customizations ({publishedDesigns.length})
          </h3>
          <div className="divide-y divide-slate-100">
            {publishedDesigns.map((pub) => {
              const matched = products.find((p) => p.id === pub.productId);
              return (
                <div key={pub.productId} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <strong className="text-slate-900 text-sm">
                      {matched?.name || pub.productId}
                    </strong>
                    <div className="text-slate-500 text-[11px]">
                      Approved by {pub.approvedBy} on{" "}
                      {pub.approvedAt ? new Date(pub.approvedAt).toLocaleDateString() : "Active"}
                    </div>
                  </div>
                  <Link
                    to={`/product/${pub.productId}`}
                    className="text-xs font-bold text-[#0e4b5d] hover:underline"
                  >
                    View Live Page →
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
