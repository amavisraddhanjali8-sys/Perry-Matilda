import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  App as AntdApp,
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Input,
  Popconfirm,
} from "antd";
import {
  FiEdit2,
  FiExternalLink,
  FiEye,
  FiFolder,
  FiLink,
  FiPercent,
  FiPlus,
  FiSearch,
  FiTrash2,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import AdminPortalShell from "../components/AdminPortalShell";
import AdminProductDetailFields from "../components/AdminProductDetailFields";
import { AD_APPROVALS_UPDATED_EVENT } from "../components/AdApprovalQueuePanel";
import PromoCardSetupModal, { type ProductPromoScope } from "../components/PromoCardSetupModal";
import { PromoTicketMiniSwatch } from "../components/PromoTicketVisuals";
import SafeImage from "../components/SafeImage";
import { authFetch } from "../utils/adminPortalHelpers";
import { formatLkr } from "../../../shared/currencyHelpers";
import { isAdminPublisherRole } from "../../../shared/roleHelpers";
import {
  PROMO_CARDS_UPDATED_EVENT,
  normalizePromoOfferItem,
  type PromoOfferItem,
} from "../../../shared/promoHelpers";
import {
  DEFAULT_PRODUCT_CATEGORIES,
  normalizeDesignItem,
  type DesignItem,
  type ProductCategory,
} from "../../../shared/productCatalogHelpers";

function ViewAllDesigns() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const isAdmin = isAdminPublisherRole(user?.role);
  const navigate = useNavigate();
  const [designs, setDesigns] = useState<DesignItem[]>([]);
  const [allDesignsForLinking, setAllDesignsForLinking] = useState<DesignItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const [editingDraft, setEditingDraft] = useState<DesignItem | null>(null);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [promoScope, setPromoScope] = useState<ProductPromoScope | null>(null);
  const [promoCards, setPromoCards] = useState<PromoOfferItem[]>([]);
  const [loadingPromos, setLoadingPromos] = useState(false);
  const [promoListModalOpen, setPromoListModalOpen] = useState(false);
  const [showAllPromoCards, setShowAllPromoCards] = useState(true);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [editingPromoCard, setEditingPromoCard] = useState<PromoOfferItem | null>(null);
  const [categoryOptions, setCategoryOptions] = useState<{ label: string; value: string }[]>(
    DEFAULT_PRODUCT_CATEGORIES.map((c) => ({ label: c.name, value: c.name }))
  );

  const fetchDesigns = useCallback(async (page = 1, limit = 10) => {
    try {
      setLoading(true);
      const [pageRes, allRes] = await Promise.all([
        AxiosConfig.get("/designs/all", { params: { page, limit } }),
        AxiosConfig.get("/designs/all", { params: { page: 1, limit: 100 } }),
      ]);
      const paged = Array.isArray(pageRes.data?.data)
        ? pageRes.data.data.map((d: Partial<DesignItem>) => normalizeDesignItem(d))
        : [];
      const fullList = Array.isArray(allRes.data?.data)
        ? allRes.data.data.map((d: Partial<DesignItem>) => normalizeDesignItem(d))
        : paged;

      setDesigns(paged);
      setAllDesignsForLinking(fullList);
      setTotal(pageRes.data.total || paged.length);
      setCurrentPage(pageRes.data.page || page);
      setPageSize(pageRes.data.limit || limit);
    } catch (err) {
      console.error("Error fetching designs:", err);
      message.error("Failed to fetch designs.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  const fetchPromoCards = useCallback(async () => {
    setLoadingPromos(true);
    try {
      const res = await authFetch("/api/v1/commerce/promo-cards?activeOnly=false");
      if (res.ok) {
        const json = (await res.json()) as { data?: PromoOfferItem[] };
        setPromoCards(Array.isArray(json.data) ? json.data.map(normalizePromoOfferItem) : []);
      }
    } catch {
      // ignore background fetch error
    } finally {
      setLoadingPromos(false);
    }
  }, []);

  useEffect(() => {
    fetchDesigns(1, 10);
    void fetchPromoCards();
    const handleSync = () => {
      void fetchPromoCards();
    };
    window.addEventListener(PROMO_CARDS_UPDATED_EVENT, handleSync);
    window.addEventListener(AD_APPROVALS_UPDATED_EVENT, handleSync);

    AxiosConfig.get<{ data?: ProductCategory[] } | ProductCategory[]>(
      "/products/categories"
    )
      .then((res) => {
        const list = Array.isArray(res.data)
          ? res.data
          : Array.isArray(res.data?.data)
          ? res.data.data
          : [];
        if (list.length > 0) {
          setCategoryOptions(
            list.map((c) => ({ label: c.name, value: c.name }))
          );
        }
      })
      .catch(() => {
        // default already set
      });

    return () => {
      window.removeEventListener(PROMO_CARDS_UPDATED_EVENT, handleSync);
      window.removeEventListener(AD_APPROVALS_UPDATED_EVENT, handleSync);
    };
  }, [fetchDesigns, fetchPromoCards]);

  const handleTogglePromoCard = async (card: PromoOfferItem) => {
    try {
      const res = await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(card.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: card.isActive === false }),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string; requiresApproval?: boolean };
      if (!res.ok) {
        message.error(json.message || "Failed to update promo card.");
        return;
      }
      const queued = json.requiresApproval === true || res.status === 202;
      message.success(
        json.message ||
          (queued ? "Promo status change queued for Admin approval." : "Promo card updated.")
      );
      window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
      if (queued) window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
      await fetchPromoCards();
    } catch {
      message.error("Network error updating promo card.");
    }
  };

  const handleDeletePromoCard = async (card: PromoOfferItem) => {
    try {
      const res = await authFetch(`/api/v1/commerce/promo-cards/${encodeURIComponent(card.id)}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string; requiresApproval?: boolean };
      if (!res.ok) {
        message.error(json.message || "Failed to delete promo card.");
        return;
      }
      const queued = json.requiresApproval === true || res.status === 202;
      message.success(
        json.message ||
          (queued ? "Promo removal queued for Admin approval." : "Promo card deleted.")
      );
      window.dispatchEvent(new CustomEvent(PROMO_CARDS_UPDATED_EVENT));
      if (queued) window.dispatchEvent(new CustomEvent(AD_APPROVALS_UPDATED_EVENT));
      await fetchPromoCards();
    } catch {
      message.error("Network error deleting promo card.");
    }
  };

  const handleDelete = async (designId: number | string) => {
    try {
      await AxiosConfig.delete("/designs/deleteDesign", {
        params: { designId },
      });
      message.success("Product removed from catalog.");
      fetchDesigns(currentPage, pageSize);
    } catch {
      message.error("Could not delete product.");
    }
  };

  const handleEdit = (design: DesignItem) => {
    setEditingDraft(normalizeDesignItem(design));
    setIsModalVisible(true);
  };

  const handleUploadImage = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file || !editingDraft) return;

    const data = new FormData();
    data.append("file", file);

    try {
      const res = await AxiosConfig.post<{ secure_url?: string; url?: string }>("/api/upload", data);
      const result = res.data;
      const uploadedUrl = result.secure_url || result.url;
      if (uploadedUrl) {
        setEditingDraft((prev) =>
          prev
            ? {
                ...prev,
                Design_Image: [...(prev.Design_Image || []), uploadedUrl],
              }
            : null
        );
        message.success("Image uploaded.");
        return;
      }
      message.error("Upload failed.");
    } catch {
      const reader = new FileReader();
      reader.onload = (e) => {
        if (e.target?.result) {
          setEditingDraft((prev) =>
            prev
              ? {
                  ...prev,
                  Design_Image: [...(prev.Design_Image || []), e.target!.result as string],
                }
              : null
          );
          message.success("Image loaded.");
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUpdate = async () => {
    if (!editingDraft) return;
    if (!editingDraft.Design_Name.trim()) {
      message.warning("Product Name is required.");
      return;
    }
    try {
      setSavingEdit(true);
      await AxiosConfig.put("/designs/updateDesign", editingDraft);
      message.success("Product & linked details updated.");
      setIsModalVisible(false);
      setEditingDraft(null);
      fetchDesigns(currentPage, pageSize);
    } catch {
      message.error("Failed to update product.");
    } finally {
      setSavingEdit(false);
    }
  };

  const filteredDesigns = designs.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.Design_Name?.toLowerCase().includes(q) ||
      item.Categories?.some((c) => c.toLowerCase().includes(q))
    );
  });

  const columns = [
    {
      title: "Product",
      dataIndex: "Design_Name",
      key: "Design_Name",
      render: (name: string, record: DesignItem) => {
        const thumb = record.Design_Image?.[0];
        return (
          <div className="flex items-center gap-3">
            {thumb ? (
              <SafeImage
                src={thumb}
                alt={name}
                width={48}
                height={48}
                style={{ objectFit: "cover", borderRadius: 8 }}
              />
            ) : (
              <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 shrink-0" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">{name}</div>
              <div className="text-[11px] text-slate-500 line-clamp-1 max-w-[220px]">
                {record.Design_Description}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      title: "Categories",
      dataIndex: "Categories",
      key: "Categories",
      render: (cats: string[]) => (
        <div className="flex flex-wrap gap-1">
          {cats?.slice(0, 3).map((c, idx) => (
            <Tag key={idx} style={{ margin: 0, fontSize: 11 }}>
              {c}
            </Tag>
          ))}
        </div>
      ),
    },
    {
      title: "Linked",
      dataIndex: "relatedProductIds",
      key: "relatedProductIds",
      render: (ids?: (string | number)[]) => (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#22577A] tabular-nums">
          <FiLink className="text-[11px]" />
          <span>{ids?.length || 0}</span>
        </span>
      ),
    },
    {
      title: "Price",
      dataIndex: "price",
      key: "price",
      render: (price?: number) => (
        <span className="text-xs font-semibold text-slate-800 tabular-nums whitespace-nowrap">
          {price ? `LKR ${price.toLocaleString()}` : "Quote"}
        </span>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      align: "right" as const,
      render: (_: unknown, record: DesignItem) => (
        <Space size="small">
          <Button
            size="small"
            icon={<FiExternalLink />}
            onClick={() => navigate(`/products/${record.DesignID}`)}
          >
            Page
          </Button>
          <Button
            size="small"
            icon={<FiPercent />}
            onClick={() => {
              setPromoScope({
                productId: String(record.DesignID),
                productName: record.Design_Name,
                category: record.Categories?.[0],
              });
              setShowAllPromoCards(false);
              setPromoListModalOpen(true);
              void fetchPromoCards();
            }}
          >
            Promo
          </Button>
          <Button
            size="small"
            type="primary"
            style={{ background: "#22577A", borderColor: "#22577A" }}
            onClick={() => handleEdit(record)}
          >
            Edit
          </Button>
          <Popconfirm
            title="Delete product?"
            onConfirm={() => handleDelete(record.DesignID)}
            okText="Delete"
            cancelText="Cancel"
          >
            <Button size="small" danger>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <AdminPortalShell
      sectionTitle="Designs"
      stats={[
        { label: "Total", value: total },
        { label: "Showing", value: filteredDesigns.length },
        { label: "Catalog", value: "Live", tone: "green" },
        { label: "Sync", value: "Products", tone: "navy" },
      ]}
      actions={[
        {
          label: `Promo Cards (${promoCards.length})`,
          icon: <FiPercent className="text-[13px]" />,
          onClick: () => {
            setPromoScope(null);
            setShowAllPromoCards(true);
            setPromoListModalOpen(true);
            void fetchPromoCards();
          },
        },
        {
          label: "Store",
          icon: <FiEye className="text-[13px]" />,
          onClick: () => navigate("/products"),
        },
        {
          label: "Categories",
          icon: <FiFolder className="text-[13px]" />,
          onClick: () => navigate("/ProductCategoriesAdmin"),
        },
      ]}
      primaryAction={{
        label: "Add",
        icon: <FiPlus className="text-[13px]" />,
        onClick: () => navigate("/DesignAdded"),
      }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-900 m-0">Catalog</h2>
          <span className="text-xs text-slate-400 tabular-nums">
            {filteredDesigns.length}/{total}
          </span>
        </div>

        <Input
          allowClear
          prefix={<FiSearch className="text-slate-400" />}
          placeholder="Search..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full sm:max-w-[260px]"
        />
      </div>

      <Table
        rowKey="DesignID"
        columns={columns}
        dataSource={filteredDesigns}
        loading={loading}
        size="middle"
        scroll={{ x: 680 }}
        pagination={{
          current: currentPage,
          pageSize: pageSize,
          total: total,
          responsive: true,
          showSizeChanger: true,
          pageSizeOptions: ["5", "10", "20", "50"],
          onChange: (page, limit) => {
            fetchDesigns(page, limit);
          },
        }}
      />

      <Modal
        title={<span className="font-bold text-slate-900">Product</span>}
        open={isModalVisible}
        width="min(1060px, calc(100vw - 24px))"
        onOk={handleUpdate}
        confirmLoading={savingEdit}
        okText="Save"
        cancelText="Cancel"
        okButtonProps={{ style: { background: "#22577A", borderColor: "#22577A" } }}
        onCancel={() => {
          setIsModalVisible(false);
          setEditingDraft(null);
        }}
      >
        {editingDraft && (
          <div className="pt-2">
            <AdminProductDetailFields
              value={editingDraft}
              onChange={setEditingDraft}
              allDesigns={allDesignsForLinking}
              categoryOptions={categoryOptions}
              onUploadImage={handleUploadImage}
            />
          </div>
        )}
      </Modal>

      <Modal
        title={
          <div className="flex items-center justify-between pr-6">
            <span className="font-bold text-slate-900">
              {promoScope?.productName
                ? `Promo Cards · ${promoScope.productName}`
                : "Discount Promo Cards (LKR)"}
            </span>
          </div>
        }
        open={promoListModalOpen}
        width="min(880px, calc(100vw - 24px))"
        footer={null}
        onCancel={() => {
          setPromoListModalOpen(false);
          setPromoScope(null);
        }}
      >
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              {promoScope && (
                <Button
                  size="small"
                  onClick={() => setShowAllPromoCards((prev) => !prev)}
                >
                  {showAllPromoCards ? "Filter to This Product" : "Show All Promo Cards"}
                </Button>
              )}
              <span>{promoCards.length} total cards</span>
            </div>
            <Button
              type="primary"
              size="small"
              icon={<FiPlus />}
              style={{ background: "#22577A", borderColor: "#22577A" }}
              onClick={() => {
                setEditingPromoCard(null);
                setPromoModalOpen(true);
              }}
            >
              New Promo Card
            </Button>
          </div>

          {loadingPromos ? (
            <div className="py-8 text-center text-xs text-slate-500">Loading promo cards...</div>
          ) : (() => {
            const scopedList =
              promoScope && !showAllPromoCards
                ? promoCards.filter((c) => {
                    const pid = promoScope.productId ? String(promoScope.productId) : "";
                    const cat = promoScope.category ? promoScope.category.toLowerCase() : "";
                    const idMatch =
                      pid &&
                      Array.isArray(c.eligibleProductIds) &&
                      c.eligibleProductIds.some((id) => String(id) === pid);
                    const catMatch =
                      cat &&
                      Array.isArray(c.eligibleItemCategories) &&
                      c.eligibleItemCategories.some((itemCat) => itemCat.toLowerCase() === cat);
                    return idMatch || catMatch;
                  })
                : promoCards;

            if (scopedList.length === 0) {
              return (
                <div className="py-8 text-center space-y-2">
                  <p className="text-xs text-slate-500 m-0">
                    {promoScope && !showAllPromoCards
                      ? "No promo cards are specifically targeted to this product yet."
                      : "No promo cards found."}
                  </p>
                  <Button
                    size="small"
                    type="primary"
                    style={{ background: "#22577A", borderColor: "#22577A" }}
                    onClick={() => {
                      setEditingPromoCard(null);
                      setPromoModalOpen(true);
                    }}
                  >
                    Create Targeted Promo Card
                  </Button>
                </div>
              );
            }

            return (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
                {scopedList.map((card) => (
                  <div
                    key={card.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <PromoTicketMiniSwatch
                        palette={card.palette}
                        badgeType={card.badgeType}
                        discountText={card.discountDisplay.length > 6 ? "%" : card.discountDisplay}
                        notchBgClass="bg-slate-50"
                        size="sm"
                      />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-extrabold text-[#22577A] bg-white px-2 py-0.5 rounded border border-slate-200">
                          {card.code}
                        </span>
                        <Tag color={card.claimMode === "AUTOMATIC" ? "green" : "blue"} style={{ margin: 0 }}>
                          {card.claimMode === "AUTOMATIC" ? "Auto-Apply" : "Claimable"}
                        </Tag>
                        <Tag color={card.isActive === false ? "default" : "cyan"} style={{ margin: 0 }}>
                          {card.isActive === false ? "Paused" : "Active"}
                        </Tag>
                        <span className="text-xs font-bold text-slate-900 truncate">{card.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 m-0 mt-1">
                        {card.discountDisplay} {card.discountSuffix} · Min {formatLkr(card.minSpendLkr)} · {card.conditionSnippet}
                      </p>
                    </div>
                    </div>

                    <Space size="small" className="shrink-0">
                      <Button
                        size="small"
                        icon={<FiEdit2 />}
                        onClick={() => {
                          setEditingPromoCard(card);
                          setPromoModalOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        onClick={() => void handleTogglePromoCard(card)}
                      >
                        {card.isActive === false ? "Activate" : "Pause"}
                      </Button>
                      <Popconfirm
                        title={`Delete promo card "${card.code}"?`}
                        okText={isAdmin ? "Delete" : "Queue Delete"}
                        onConfirm={() => void handleDeletePromoCard(card)}
                      >
                        <Button size="small" danger icon={<FiTrash2 />} />
                      </Popconfirm>
                    </Space>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </Modal>

      <PromoCardSetupModal
        key={editingPromoCard?.id || "designs-new-promo"}
        open={promoModalOpen}
        editingCard={editingPromoCard}
        onClose={() => {
          setPromoModalOpen(false);
          setEditingPromoCard(null);
        }}
        defaultProductScope={editingPromoCard ? null : promoScope}
        onSaved={() => {
          void fetchPromoCards();
        }}
      />
    </AdminPortalShell>
  );
}

export default ViewAllDesigns;
