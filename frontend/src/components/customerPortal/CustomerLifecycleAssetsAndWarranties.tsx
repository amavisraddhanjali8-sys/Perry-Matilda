import { useState } from "react";
import { App as AntdApp, Button, Input, Modal, Progress, Tag, Upload } from "antd";
import {
  CheckCircleOutlined,
  ExclamationCircleOutlined,
  FileProtectOutlined,
  PlusOutlined,
  SwapOutlined,
  ToolOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import AxiosConfig from "../../Context/AxiosConfig";
import {
  computeRemainingWarrantyDays,
  type CustomerAssetRecord,
  type MaintenancePlanRecord,
  type WarrantyCertificateRecord,
  type WarrantyClaimRecord,
} from "../../../../shared/lifecycleCrmHelpers";

interface Props {
  assets: CustomerAssetRecord[];
  certificates: WarrantyCertificateRecord[];
  claims: WarrantyClaimRecord[];
  maintenancePlans: MaintenancePlanRecord[];
  onRefresh: () => Promise<void>;
  activeSection: "assets" | "warranties" | "maintenance";
}

export default function CustomerLifecycleAssetsAndWarranties({
  assets,
  certificates,
  claims,
  maintenancePlans,
  onRefresh,
  activeSection,
}: Props) {
  const { message } = AntdApp.useApp();

  // Register external product modal state
  const [externalModalOpen, setExternalModalOpen] = useState(false);
  const [extProductName, setExtProductName] = useState("");
  const [extVariant, setExtVariant] = useState("");
  const [extSerial, setExtSerial] = useState("");
  const [extRetailer, setExtRetailer] = useState("");
  const [extPurchaseDate, setExtPurchaseDate] = useState("");
  const [extAddress, setExtAddress] = useState("");
  const [extProofUrl, setExtProofUrl] = useState("");
  const [submittingExt, setSubmittingExt] = useState(false);

  // Ownership transfer modal
  const [transferAsset, setTransferAsset] = useState<CustomerAssetRecord | null>(null);
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [newOwnerName, setNewOwnerName] = useState("");
  const [newLocationAddress, setNewLocationAddress] = useState("");
  const [transferring, setTransferring] = useState(false);

  // Certificate preview modal
  const [previewCert, setPreviewCert] = useState<WarrantyCertificateRecord | null>(null);

  // Warranty claim modal
  const [claimCert, setClaimCert] = useState<WarrantyCertificateRecord | null>(null);
  const [claimSummary, setClaimSummary] = useState("");
  const [claimDetails, setClaimDetails] = useState("");
  const [claimEvidenceUrls, setClaimEvidenceUrls] = useState<string[]>([]);
  const [submittingClaim, setSubmittingClaim] = useState(false);

  const handleUploadFile = async (file: File, onUploaded: (url: string) => void) => {
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await AxiosConfig.post("/api/upload", fd);
      const url = res.data?.secure_url || res.data?.url;
      if (url) {
        onUploaded(url);
        message.success("Uploaded");
      }
    } catch {
      message.error("Upload failed");
    }
    return false;
  };

  const handleRegisterExternal = async () => {
    if (!extProductName.trim() || !extSerial.trim()) {
      message.warning("Product name and serial number are required.");
      return;
    }
    setSubmittingExt(true);
    try {
      await AxiosConfig.post("/api/v1/lifecycle/assets/register", {
        productName: extProductName.trim(),
        variantLabel: extVariant.trim() || "External Specification",
        serialNumber: extSerial.trim(),
        ownershipSource: "EXTERNAL_REGISTRATION",
        externalRetailer: extRetailer.trim() || "Third-Party Retailer",
        purchaseDate: extPurchaseDate || new Date().toISOString(),
        addressLine: extAddress.trim(),
        proofDocumentUrl: extProofUrl.trim(),
        proofDocumentTitle: "External Purchase Proof",
      });
      message.success("External product registered and submitted for verification.");
      setExternalModalOpen(false);
      setExtProductName("");
      setExtVariant("");
      setExtSerial("");
      setExtRetailer("");
      setExtAddress("");
      setExtProofUrl("");
      await onRefresh();
    } catch {
      message.error("Could not register product.");
    } finally {
      setSubmittingExt(false);
    }
  };

  const handleTransferOwnership = async () => {
    if (!transferAsset || !newOwnerEmail.trim()) {
      message.warning("Please enter the new owner's email address.");
      return;
    }
    setTransferring(true);
    try {
      await AxiosConfig.post(`/api/v1/lifecycle/assets/${transferAsset.id}/transfer`, {
        newOwnerEmail: newOwnerEmail.trim(),
        newOwnerName: newOwnerName.trim(),
        newLocationAddress: newLocationAddress.trim(),
      });
      message.success("Ownership transfer deed recorded.");
      setTransferAsset(null);
      setNewOwnerEmail("");
      setNewOwnerName("");
      setNewLocationAddress("");
      await onRefresh();
    } catch (err: unknown) {
      const errMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Transfer failed.";
      message.error(errMsg);
    } finally {
      setTransferring(false);
    }
  };

  const handleSubmitClaim = async () => {
    if (!claimCert || !claimSummary.trim()) {
      message.warning("Please provide a short issue summary.");
      return;
    }
    setSubmittingClaim(true);
    try {
      await AxiosConfig.post("/api/v1/lifecycle/warranties/claims", {
        certificateId: claimCert.id,
        issueSummary: claimSummary.trim(),
        issueDetails: claimDetails.trim() || claimSummary.trim(),
        evidenceUrls: claimEvidenceUrls,
      });
      message.success("Warranty claim submitted with evidence.");
      setClaimCert(null);
      setClaimSummary("");
      setClaimDetails("");
      setClaimEvidenceUrls([]);
      await onRefresh();
    } catch {
      message.error("Could not submit claim.");
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleCustomerClaimDecision = async (claimId: number, accept: boolean) => {
    try {
      await AxiosConfig.patch(`/api/v1/lifecycle/warranties/claims/${claimId}`, {
        status: accept ? "ACCEPTED_CLOSED" : "ESCALATED_COMPLAINT",
        customerAccepted: accept,
        customerAcceptanceNote: accept
          ? "Customer accepted warranty repair/resolution."
          : "Customer escalated warranty claim to formal complaint review.",
      });
      message.success(accept ? "Resolution accepted." : "Escalated to Supervisor Complaints Desk.");
      await onRefresh();
    } catch {
      message.error("Failed to update claim.");
    }
  };

  if (activeSection === "assets") {
    return (
      <div className="pt-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 m-0">
              Digital Product Ownership Register
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Permanent ownership records, handover documents, installed components, location logs, and authorized transfers.
            </p>
          </div>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setExternalModalOpen(true)}
            className="bg-[#22577A] rounded-xl text-xs font-semibold"
          >
            Register External Product
          </Button>
        </div>

        {assets.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl text-slate-500 text-xs">
            No registered products yet. Innovista orders appear automatically after handover, or register externally purchased products above.
          </div>
        ) : (
          <div className="space-y-4">
            {assets.map((asset) => (
              <article key={asset.id} className="border border-slate-200 rounded-2xl p-5 bg-white space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#22577A] bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg">
                        {asset.assetTag}
                      </span>
                      <Tag
                        color={
                          asset.verificationStatus === "VERIFIED"
                            ? "success"
                            : asset.verificationStatus === "REJECTED"
                              ? "error"
                              : "gold"
                        }
                        className="rounded-full text-[11px] border-0"
                      >
                        {asset.verificationStatus}
                      </Tag>
                      <Tag className="rounded-full text-[11px] border-0 bg-slate-100 text-slate-700">
                        {asset.ownershipSource === "EXTERNAL_REGISTRATION" ? "External Purchase" : "Innovista Purchase"}
                      </Tag>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 m-0 mt-1.5">
                      {asset.productName} <span className="text-xs font-normal text-slate-500">({asset.variantLabel})</span>
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Serial: <span className="font-mono font-semibold text-slate-700">{asset.serialNumber}</span> · Purchased{" "}
                      {new Date(asset.purchaseDate).toLocaleDateString()}
                      {asset.externalRetailer ? ` · Seller: ${asset.externalRetailer}` : ""}
                    </div>
                  </div>
                  <Button
                    size="small"
                    icon={<SwapOutlined />}
                    onClick={() => setTransferAsset(asset)}
                    className="rounded-xl text-xs font-semibold"
                  >
                    Transfer Ownership
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100">
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="font-bold text-slate-700 mb-1">Installed Locations ({asset.locations.length})</div>
                    {asset.locations.length === 0 ? (
                      <div className="text-slate-400">No site location logged</div>
                    ) : (
                      asset.locations.slice(0, 2).map((l) => (
                        <div key={l.id} className="text-slate-600">
                          <span className="font-semibold">{l.locationLabel}:</span> {l.addressLine} {l.isCurrent ? "(Current)" : ""}
                        </div>
                      ))
                    )}
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="font-bold text-slate-700 mb-1">Components ({asset.components.length})</div>
                    {asset.components.map((c) => (
                      <div key={c.id} className="text-slate-600 truncate">
                        • {c.componentName} ({c.warrantyMonths}m)
                      </div>
                    ))}
                  </div>
                  <div className="bg-slate-50 rounded-xl p-3">
                    <div className="font-bold text-slate-700 mb-1">Audit &amp; Lifecycle Events ({asset.events.length})</div>
                    {asset.events.slice(0, 2).map((ev) => (
                      <div key={ev.id} className="text-slate-600 truncate">
                        • {ev.summary}
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <Modal
          title="Register Externally Purchased Product"
          open={externalModalOpen}
          onCancel={() => setExternalModalOpen(false)}
          onOk={handleRegisterExternal}
          confirmLoading={submittingExt}
          okText="Submit for Verification"
          okButtonProps={{ className: "bg-[#22577A]" }}
        >
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Product Name *</label>
              <Input value={extProductName} onChange={(e) => setExtProductName(e.target.value)} placeholder="e.g., Architectural Aluminium Sliding Door" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Model / Variant</label>
                <Input value={extVariant} onChange={(e) => setExtVariant(e.target.value)} placeholder="e.g., Slimline Black 3-Track" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Serial Number *</label>
                <Input value={extSerial} onChange={(e) => setExtSerial(e.target.value)} placeholder="SN-XXXX" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Retailer / Installer</label>
                <Input value={extRetailer} onChange={(e) => setExtRetailer(e.target.value)} placeholder="Authorized Dealer" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Purchase Date</label>
                <Input type="date" value={extPurchaseDate} onChange={(e) => setExtPurchaseDate(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Installation Site Address</label>
              <Input value={extAddress} onChange={(e) => setExtAddress(e.target.value)} placeholder="Property address & room" />
            </div>
            <div className="flex items-center gap-2">
              <Upload showUploadList={false} beforeUpload={(f) => handleUploadFile(f, setExtProofUrl)}>
                <Button icon={<UploadOutlined />} size="small">Upload Invoice / Proof</Button>
              </Upload>
              {extProofUrl && <span className="text-xs text-emerald-600 font-semibold">Proof attached</span>}
            </div>
          </div>
        </Modal>

        <Modal
          title={`Authorize Ownership Transfer (${transferAsset?.assetTag || ""})`}
          open={Boolean(transferAsset)}
          onCancel={() => setTransferAsset(null)}
          onOk={handleTransferOwnership}
          confirmLoading={transferring}
          okText="Execute Transfer Deed"
          okButtonProps={{ className: "bg-[#22577A]" }}
        >
          <div className="space-y-3 pt-2">
            <p className="text-xs text-slate-600 m-0">
              Transferring ownership generates an immutable transfer code and assigns future servicing &amp; warranty records to the new owner.
            </p>
            <div>
              <label className="text-xs font-semibold text-slate-700">New Owner Email *</label>
              <Input value={newOwnerEmail} onChange={(e) => setNewOwnerEmail(e.target.value)} placeholder="buyer@company.lk" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">New Owner Full Name</label>
              <Input value={newOwnerName} onChange={(e) => setNewOwnerName(e.target.value)} placeholder="Full Name" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Updated Installation Address (if relocated)</label>
              <Input value={newLocationAddress} onChange={(e) => setNewLocationAddress(e.target.value)} placeholder="Optional new address" />
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  if (activeSection === "warranties") {
    return (
      <div className="pt-4 space-y-6">
        <div>
          <h2 className="text-base font-bold text-slate-900 m-0">Digital Warranty Certificates &amp; Live Tracking</h2>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            Purchase-time warranty policy snapshots, multi-component remaining coverage periods, and claim processing.
          </p>
        </div>

        {certificates.length === 0 ? (
          <div className="py-10 text-center border border-dashed border-slate-200 rounded-2xl text-slate-500 text-xs">
            No warranty certificates issued yet. Certificates are issued automatically upon product handover.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map((cert) => {
              const overall = computeRemainingWarrantyDays(cert.expiryDate);
              return (
                <article key={cert.id} className="border border-slate-200 rounded-2xl p-5 bg-white space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-[#22577A] bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                        {cert.certificateNumber}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mt-1.5 m-0">{cert.productName}</h3>
                      <div className="text-[11px] text-slate-500">Provider: {cert.warrantyProvider}</div>
                    </div>
                    <Tag color={overall.isExpired ? "error" : "success"} className="rounded-full border-0 text-[11px]">
                      {overall.isExpired ? "EXPIRED" : `${overall.daysRemaining}d left`}
                    </Tag>
                  </div>

                  <div className="space-y-2 pt-1">
                    {cert.periods.map((p, i) => {
                      const rem = computeRemainingWarrantyDays(p.expiryDate);
                      return (
                        <div key={i} className="bg-slate-50 rounded-xl p-2.5">
                          <div className="flex justify-between text-[11px] font-semibold text-slate-700">
                            <span>{p.periodLabel} ({p.durationMonths}m)</span>
                            <span>{rem.isExpired ? "Expired" : `${rem.daysRemaining} days left`}</span>
                          </div>
                          <Progress
                            percent={100 - rem.percentElapsed}
                            showInfo={false}
                            size="small"
                            strokeColor={rem.isExpired ? "#ef4444" : "#22577A"}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="small" icon={<FileProtectOutlined />} onClick={() => setPreviewCert(cert)} className="rounded-lg text-xs">
                      View Certificate &amp; Snapshot
                    </Button>
                    <Button
                      type="primary"
                      size="small"
                      onClick={() => setClaimCert(cert)}
                      className="bg-[#22577A] rounded-lg text-xs font-semibold"
                    >
                      Submit Warranty Claim
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Claim History & Acceptance / Escalation */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 m-0">Warranty Claim History ({claims.length})</h3>
          {claims.length === 0 ? (
            <div className="text-xs text-slate-400">No warranty claims filed.</div>
          ) : (
            claims.map((c) => (
              <div key={c.id} className="border border-slate-200 rounded-2xl p-4 bg-white space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-xs text-slate-900">{c.claimNumber}</span>
                    <Tag color="processing" className="rounded-full border-0 text-[11px]">{c.status}</Tag>
                    {c.coverageDecision && (
                      <Tag color={c.coverageDecision === "COVERED" ? "success" : "gold"} className="rounded-full border-0 text-[11px]">
                        Coverage: {c.coverageDecision}
                      </Tag>
                    )}
                  </div>
                  {c.assignedTechnicianName && (
                    <span className="text-xs text-slate-600 font-semibold">Technician: {c.assignedTechnicianName}</span>
                  )}
                </div>
                <div className="text-xs font-semibold text-slate-800">{c.productName}: {c.issueSummary}</div>
                {c.decisionReason && (
                  <div className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                    <strong>Decision Reason:</strong> {c.decisionReason}
                  </div>
                )}
                {(c.status === "AWAITING_CUSTOMER_ACCEPTANCE" || c.status === "REJECTED") && !c.customerAccepted && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {c.status === "AWAITING_CUSTOMER_ACCEPTANCE" && (
                      <Button
                        type="primary"
                        size="small"
                        icon={<CheckCircleOutlined />}
                        onClick={() => handleCustomerClaimDecision(c.id, true)}
                        className="bg-emerald-600 rounded-lg text-xs"
                      >
                        Accept Resolution &amp; Close
                      </Button>
                    )}
                    <Button
                      danger
                      size="small"
                      icon={<ExclamationCircleOutlined />}
                      onClick={() => handleCustomerClaimDecision(c.id, false)}
                      className="rounded-lg text-xs"
                    >
                      Escalate to Complaint
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <Modal
          title={`Digital Warranty Certificate — ${previewCert?.certificateNumber || ""}`}
          open={Boolean(previewCert)}
          onCancel={() => setPreviewCert(null)}
          footer={[
            <Button key="print" onClick={() => window.print()}>Print Certificate</Button>,
            <Button key="close" type="primary" className="bg-[#22577A]" onClick={() => setPreviewCert(null)}>Close</Button>,
          ]}
          width={680}
        >
          {previewCert && (
            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 space-y-1">
                <div className="font-bold text-sm text-[#22577A]">{previewCert.productName} ({previewCert.variantLabel})</div>
                <div>Holder: {previewCert.customerName} ({previewCert.customerEmail})</div>
                <div>Provider: {previewCert.warrantyProvider}</div>
                <div>Issued: {new Date(previewCert.issuedAt).toLocaleDateString()} · Final Expiry: {new Date(previewCert.expiryDate).toLocaleDateString()}</div>
              </div>
              <div>
                <div className="font-bold text-slate-800">Coverage Terms:</div>
                <p className="text-slate-600 m-0">{previewCert.coverageTerms}</p>
              </div>
              <div>
                <div className="font-bold text-slate-800">Exclusions:</div>
                <ul className="list-disc pl-4 text-slate-600 m-0">
                  {previewCert.exclusions.map((ex, i) => <li key={i}>{ex}</li>)}
                </ul>
              </div>
              <div>
                <div className="font-bold text-slate-800">Claim Procedure:</div>
                <p className="text-slate-600 m-0">{previewCert.claimProcedure}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
                <div className="font-bold text-slate-700 mb-1">Immutable Purchase-Time Policy Snapshot</div>
                <pre className="text-[10px] text-slate-600 overflow-x-auto m-0">
                  {JSON.stringify(previewCert.policySnapshot, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </Modal>

        <Modal
          title={`Submit Warranty Claim (${claimCert?.certificateNumber || ""})`}
          open={Boolean(claimCert)}
          onCancel={() => setClaimCert(null)}
          onOk={handleSubmitClaim}
          confirmLoading={submittingClaim}
          okText="Submit Claim"
          okButtonProps={{ className: "bg-[#22577A]" }}
        >
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Issue Summary *</label>
              <Input value={claimSummary} onChange={(e) => setClaimSummary(e.target.value)} placeholder="e.g., Roller bearing stiffness on track 2" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Detailed Description</label>
              <Input.TextArea rows={3} value={claimDetails} onChange={(e) => setClaimDetails(e.target.value)} placeholder="Describe symptoms, noise, alignment or coating issue..." />
            </div>
            <div className="space-y-1">
              <Upload
                showUploadList={false}
                beforeUpload={(f) => handleUploadFile(f, (url) => setClaimEvidenceUrls((prev) => [...prev, url]))}
              >
                <Button icon={<UploadOutlined />} size="small">Upload Evidence Photo / Video</Button>
              </Upload>
              {claimEvidenceUrls.length > 0 && (
                <div className="text-xs text-emerald-600 font-semibold">{claimEvidenceUrls.length} evidence file(s) attached</div>
              )}
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  // Maintenance Plans section
  return (
    <div className="pt-4 space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-900 m-0">Maintenance Schedules, Service Reports &amp; Recommendations</h2>
        <p className="text-xs text-slate-500 m-0 mt-0.5">
          Preventive schedules based on manufacturer instructions or qualified engineer review to keep warranties valid.
        </p>
      </div>
      {maintenancePlans.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-slate-200 rounded-2xl text-slate-500 text-xs">
          No maintenance schedules assigned yet. Schedules are activated automatically upon installation handover.
        </div>
      ) : (
        <div className="space-y-4">
          {maintenancePlans.map((plan) => (
            <article key={plan.id} className="border border-slate-200 rounded-2xl p-5 bg-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#22577A] bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">{plan.planCode}</span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1 m-0">{plan.productName}</h3>
                  <div className="text-[11px] text-slate-500">
                    Basis: {plan.basis.replace(/_/g, " ")} · Every {plan.intervalDays} days · Next Due:{" "}
                    <strong>{new Date(plan.nextDueDate).toLocaleDateString()}</strong>
                  </div>
                </div>
                <Tag color="blue" className="rounded-full border-0 text-xs">{plan.status}</Tag>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 text-xs">
                <div className="font-bold text-slate-700 mb-1 flex items-center gap-1"><ToolOutlined /> Recommended Tasks</div>
                <ul className="list-disc pl-4 m-0 text-slate-600 space-y-0.5">
                  {plan.recommendedTasks.map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </div>
              {plan.records.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-700">Completed Service Reports ({plan.records.length})</div>
                  {plan.records.map((rec) => (
                    <div key={rec.id} className="text-xs border border-slate-100 rounded-xl p-2.5 flex justify-between items-center bg-slate-50/50">
                      <div>
                        <div className="font-semibold text-slate-800">{rec.summary}</div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(rec.performedAt).toLocaleDateString()} · Tech: {rec.technicianName} · Note: {rec.recommendations}
                        </div>
                      </div>
                      <Tag color="success" className="border-0 rounded-full">Condition {rec.conditionScore}/5</Tag>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
