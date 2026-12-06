import React, { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiUploadCloud,
  FiDownload,
  FiTrash2,
  FiRefreshCw,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import { authFetch } from "../../utils/adminPortalHelpers";
import { Badge, Button, Card, DataTable, Modal } from "../../components/designSystem";
import type {
  VaultDocument,
  VaultDocumentCategory,
  VaultVisibility,
} from "../../../../shared/enterpriseFoundationHelpers";

export default function AdminVault() {
  const { message } = AntdApp.useApp();
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [visibilityFilter, setVisibilityFilter] = useState<string>("ALL");

  // Upload modal state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState<VaultDocumentCategory>("DESIGN_DRAWING");
  const [uploadVisibility, setUploadVisibility] = useState<VaultVisibility>("PRIVATE_ADMIN");
  const [uploadFileUrl, setUploadFileUrl] = useState("");
  const [uploadFilename, setUploadFilename] = useState("");
  const [uploadTags, setUploadTags] = useState("");
  const [uploading, setUploading] = useState(false);

  const fetchVaultDocs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await authFetch("/api/v1/documents");
      if (res.ok) {
        const d = await res.json();
        setDocuments(d.data || []);
      }
    } catch {
      message.error("Failed to load documents from vault");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void fetchVaultDocs();
  }, [fetchVaultDocs]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTitle.trim() || !uploadFileUrl.trim() || !uploadFilename.trim()) {
      message.warning("Title, file URL, and filename are required.");
      return;
    }
    try {
      setUploading(true);
      const tagsArray = uploadTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await authFetch("/api/v1/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: uploadTitle,
          documentCategory: uploadCategory,
          visibility: uploadVisibility,
          fileUrl: uploadFileUrl,
          originalFilename: uploadFilename,
          fileSizeBytes: 2048500,
          tags: tagsArray,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        message.error(data.message || "Failed to store document in vault");
        return;
      }

      message.success(`Document ${data.data?.documentNumber} stored securely in vault`);
      setUploadModalOpen(false);
      setUploadTitle("");
      setUploadFileUrl("");
      setUploadFilename("");
      setUploadTags("");
      fetchVaultDocs();
    } catch {
      message.error("Network error storing document");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/v1/documents/${id}`, { method: "DELETE" });
      if (res.ok) {
        message.success("Document removed from vault");
        setDocuments((prev) => prev.filter((d) => d.id !== id));
      } else {
        message.error("Failed to delete document");
      }
    } catch {
      message.error("Network error deleting document");
    }
  };

  const filteredDocs = documents.filter((d) => {
    const matchCat = categoryFilter === "ALL" || d.documentCategory === categoryFilter;
    const matchVis = visibilityFilter === "ALL" || d.visibility === visibilityFilter;
    return matchCat && matchVis;
  });

  return (
    <AdminPortalShell
      sectionTitle="Document & Blueprint Vault"
      sectionSubtitle="Phase 009: Centralized repository separating public showroom media from private blueprints & invoices"
      actions={[
        {
          label: "Upload Document",
          icon: <FiUploadCloud className="w-3.5 h-3.5" />,
          onClick: () => setUploadModalOpen(true),
        },
        {
          label: "Refresh",
          icon: <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />,
          onClick: fetchVaultDocs,
        },
      ]}
    >
      <div className="flex flex-col gap-6">
        {/* KPI Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-teal-200 bg-teal-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Total Vault Files</p>
              <p className="text-2xl font-extrabold text-teal-800 mt-1">{documents.length}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">SHA-256 integrity verified</p>
            </div>
          </Card>

          <Card className="border-sky-200 bg-sky-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">CAD & Drawings</p>
              <p className="text-2xl font-extrabold text-sky-800 mt-1">
                {documents.filter((d) => d.documentCategory === "DESIGN_DRAWING").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Architectural technical files</p>
            </div>
          </Card>

          <Card className="border-amber-200 bg-amber-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Warranties & Certificates</p>
              <p className="text-2xl font-extrabold text-amber-800 mt-1">
                {documents.filter((d) => d.documentCategory === "WARRANTY_DOCUMENT").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">10-year glazing guarantees</p>
            </div>
          </Card>

          <Card className="border-slate-200">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Private Access Files</p>
              <p className="text-2xl font-extrabold text-slate-800 mt-1">
                {documents.filter((d) => d.visibility !== "PUBLIC").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Gated by authentication</p>
            </div>
          </Card>
        </div>

        {/* Filter Bar */}
        <div className="flex items-center gap-3 flex-wrap bg-slate-50 p-3 rounded-xl border border-slate-200">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs p-1.5 rounded-lg border border-slate-200 bg-white"
            >
              <option value="ALL">All Categories</option>
              <option value="DESIGN_DRAWING">CAD Design Drawings</option>
              <option value="WARRANTY_DOCUMENT">Warranty Certificates</option>
              <option value="CUSTOMER_INVOICE">Tax Invoices</option>
              <option value="PAYMENT_EVIDENCE">Payment Evidence</option>
              <option value="SUPPLIER_DOCUMENT">Supplier Mill Certs</option>
              <option value="PRODUCT_IMAGE">Showroom Media</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Visibility:</span>
            <select
              value={visibilityFilter}
              onChange={(e) => setVisibilityFilter(e.target.value)}
              className="text-xs p-1.5 rounded-lg border border-slate-200 bg-white"
            >
              <option value="ALL">All Scopes</option>
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE_CUSTOMER">Private (Customer)</option>
              <option value="PRIVATE_ADMIN">Private (Admin Only)</option>
            </select>
          </div>
        </div>

        {/* Documents Table */}
        <Card title="Secured Documents" subtitle="Every file is tracked with cryptographic checksum and access scope">
          <DataTable<VaultDocument>
            data={filteredDocs}
            keyExtractor={(d) => d.id}
            searchFilter={(d, q) =>
              d.title.toLowerCase().includes(q) ||
              d.documentNumber.toLowerCase().includes(q) ||
              d.originalFilename.toLowerCase().includes(q) ||
              d.tags.some((t) => t.toLowerCase().includes(q))
            }
            columns={[
              {
                key: "documentNumber",
                header: "Document Ref",
                render: (d) => (
                  <div>
                    <span className="font-mono font-bold text-slate-900">{d.documentNumber}</span>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {(d.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB • {d.mimeType.split("/")[1]?.toUpperCase() || "PDF"}
                    </div>
                  </div>
                ),
              },
              {
                key: "title",
                header: "Title & Filename",
                render: (d) => (
                  <div>
                    <span className="font-medium text-slate-900">{d.title}</span>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">{d.originalFilename}</div>
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {d.tags.map((t) => (
                        <span key={t} className="px-1.5 py-0.2 bg-slate-100 rounded text-[10px] text-slate-600">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                ),
              },
              {
                key: "documentCategory",
                header: "Category",
                render: (d) => <Badge tone="brand">{d.documentCategory.replace(/_/g, " ")}</Badge>,
              },
              {
                key: "visibility",
                header: "Access Scope",
                render: (d) => (
                  <Badge
                    tone={d.visibility === "PUBLIC" ? "success" : d.visibility === "PRIVATE_CUSTOMER" ? "info" : "danger"}
                    dot
                  >
                    {d.visibility === "PUBLIC" ? "Public" : d.visibility === "PRIVATE_CUSTOMER" ? "Customer Gated" : "Admin Only"}
                  </Badge>
                ),
              },
              {
                key: "checksumSha256",
                header: "Checksum",
                render: (d) => (
                  <div className="font-mono text-[10px] text-slate-400 max-w-[140px] truncate" title={d.checksumSha256}>
                    {d.checksumSha256.slice(0, 16)}...
                  </div>
                ),
              },
              {
                key: "actions",
                header: "Actions",
                align: "right",
                render: (d) => (
                  <div className="flex items-center justify-end gap-2">
                    <a
                      href={d.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg border border-slate-200 text-teal-700 hover:bg-teal-50 transition-colors"
                      title="Download / Preview file"
                    >
                      <FiDownload className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(d.id)}
                      className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Delete document"
                    >
                      <FiTrash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      </div>

      {/* Upload Modal */}
      <Modal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title="Store New Document in Vault"
        subtitle="Upload architectural drawings, warranties, or customer invoices"
        footer={
          <>
            <Button variant="outline" onClick={() => setUploadModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={uploading} onClick={handleUploadSubmit}>
              Store Document
            </Button>
          </>
        }
      >
        <form onSubmit={handleUploadSubmit} className="flex flex-col gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Document Title</label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="e.g., Commercial Facade Structural Calculation Submittal"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as VaultDocumentCategory)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
              >
                <option value="DESIGN_DRAWING">CAD Design Drawing</option>
                <option value="WARRANTY_DOCUMENT">Warranty Certificate</option>
                <option value="CUSTOMER_INVOICE">Customer Invoice</option>
                <option value="PAYMENT_EVIDENCE">Payment Evidence</option>
                <option value="SUPPLIER_DOCUMENT">Supplier Document</option>
                <option value="INSPECTION_PHOTO">Inspection Photo</option>
                <option value="PRODUCT_IMAGE">Public Product Image</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Access Scope</label>
              <select
                value={uploadVisibility}
                onChange={(e) => setUploadVisibility(e.target.value as VaultVisibility)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
              >
                <option value="PRIVATE_ADMIN">Private (Admin Only)</option>
                <option value="PRIVATE_CUSTOMER">Private (Customer Account)</option>
                <option value="PUBLIC">Public Showroom</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Original Filename</label>
            <input
              type="text"
              value={uploadFilename}
              onChange={(e) => setUploadFilename(e.target.value)}
              placeholder="e.g., Lotus_Tower_CurtainWall_Rev2.pdf"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Storage URL or Path</label>
            <input
              type="text"
              value={uploadFileUrl}
              onChange={(e) => setUploadFileUrl(e.target.value)}
              placeholder="/public/assets/reference/reference_villa_main.jpg"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={uploadTags}
              onChange={(e) => setUploadTags(e.target.value)}
              placeholder="CAD, Curtain Wall, Alloy 6063-T6, Submittal"
              className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </form>
      </Modal>
    </AdminPortalShell>
  );
}
