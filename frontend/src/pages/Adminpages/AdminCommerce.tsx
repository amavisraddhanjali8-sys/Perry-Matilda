import { useCallback, useEffect, useState } from "react";
import { App as AntdApp } from "antd";
import {
  FiShoppingBag,
  FiTag,
  FiPercent,
  FiDollarSign,
  FiTv,
  FiMessageSquare,
  FiCompass,
  FiBookOpen,
  FiRefreshCw,
  FiPlus,
  FiTrendingUp,
} from "react-icons/fi";
import AdminPortalShell from "../../components/AdminPortalShell";
import TopRibbonEditor from "../../components/TopRibbonEditor";
import { authFetch } from "../../utils/adminPortalHelpers";
import { Badge, Button, Card, DataTable, Modal } from "../../components/designSystem";
import {
  formatCurrencyUsd,
  type PromotionRecord,
  type CouponRecord,
  type NegotiatedOfferRecord,
  type AuctionItemRecord,
  type AdRecord,
  type PopupRecord,
  type MarketingCampaignRecord,
  type ContentGuideItem,
  type SavedCartRecord,
  DEFAULT_PROMOTIONS,
  DEFAULT_COUPONS,
  DEFAULT_OFFERS,
  DEFAULT_AUCTIONS,
  DEFAULT_ADS,
  DEFAULT_POPUPS,
  DEFAULT_CAMPAIGNS,
  DEFAULT_CONTENT_GUIDES,
} from "../../../../shared/commercePlatformHelpers";

export default function AdminCommerce() {
  const { message } = AntdApp.useApp();
  const [activeTab, setActiveTab] = useState<
    "promotions" | "coupons" | "offers" | "auctions" | "ads" | "popups" | "campaigns" | "guides" | "carts"
  >("promotions");
  const [loading, setLoading] = useState(false);

  // Data states
  const [promotions, setPromotions] = useState<PromotionRecord[]>(DEFAULT_PROMOTIONS);
  const [coupons, setCoupons] = useState<CouponRecord[]>(DEFAULT_COUPONS);
  const [offers, setOffers] = useState<NegotiatedOfferRecord[]>(DEFAULT_OFFERS);
  const [auctions, setAuctions] = useState<AuctionItemRecord[]>(DEFAULT_AUCTIONS);
  const [ads, setAds] = useState<AdRecord[]>(DEFAULT_ADS);
  const [popups, setPopups] = useState<PopupRecord[]>(DEFAULT_POPUPS);
  const [campaigns, setCampaigns] = useState<MarketingCampaignRecord[]>(DEFAULT_CAMPAIGNS);
  const [guides, setGuides] = useState<ContentGuideItem[]>(DEFAULT_CONTENT_GUIDES);
  const [savedCarts, setSavedCarts] = useState<SavedCartRecord[]>([]);

  // Modals
  const [selectedOffer, setSelectedOffer] = useState<NegotiatedOfferRecord | null>(null);
  const [counterPrice, setCounterPrice] = useState<number>(0);
  const [counterNotes, setCounterNotes] = useState<string>("");

  const [newPromoModal, setNewPromoModal] = useState(false);
  const [newPromoTitle, setNewPromoTitle] = useState("");
  const [newPromoType, setNewPromoType] = useState<PromotionRecord["promoType"]>("PERCENTAGE_DISCOUNT");
  const [newPromoValue, setNewPromoValue] = useState(10);

  const fetchCommerceData = useCallback(async () => {
    try {
      setLoading(true);
      const [promosRes, coupRes, offRes, aucRes, adsRes, popRes, campRes, guideRes, cartsRes] =
        await Promise.all([
          authFetch("/api/v1/commerce/promotions"),
          authFetch("/api/v1/commerce/coupons"),
          authFetch("/api/v1/commerce/offers"),
          authFetch("/api/v1/commerce/auctions"),
          authFetch("/api/v1/commerce/ads"),
          authFetch("/api/v1/commerce/popups"),
          authFetch("/api/v1/commerce/campaigns"),
          authFetch("/api/v1/commerce/guides"),
          authFetch("/api/v1/commerce/cart/saved"),
        ]);

      if (promosRes.ok) setPromotions((await promosRes.json()).data || DEFAULT_PROMOTIONS);
      if (coupRes.ok) setCoupons((await coupRes.json()).data || DEFAULT_COUPONS);
      if (offRes.ok) setOffers((await offRes.json()).data || DEFAULT_OFFERS);
      if (aucRes.ok) setAuctions((await aucRes.json()).data || DEFAULT_AUCTIONS);
      if (adsRes.ok) setAds((await adsRes.json()).data || DEFAULT_ADS);
      if (popRes.ok) setPopups((await popRes.json()).data || DEFAULT_POPUPS);
      if (campRes.ok) setCampaigns((await campRes.json()).data || DEFAULT_CAMPAIGNS);
      if (guideRes.ok) setGuides((await guideRes.json()).data || DEFAULT_CONTENT_GUIDES);
      if (cartsRes.ok) setSavedCarts((await cartsRes.json()).data || []);
    } catch {
      message.error("Failed to refresh commerce platform data.");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    void fetchCommerceData();
  }, [fetchCommerceData]);

  const handleOfferDecision = async (
    status: "ACCEPTED" | "COUNTER_OFFERED" | "REJECTED"
  ) => {
    if (!selectedOffer) return;
    try {
      const res = await authFetch(`/api/v1/commerce/offers/${selectedOffer.id}/decide`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          counterOfferedPrice: status === "COUNTER_OFFERED" ? counterPrice : undefined,
          adminNotes: counterNotes,
        }),
      });
      if (res.ok) {
        message.success(`Offer marked as ${status}`);
        setSelectedOffer(null);
        void fetchCommerceData();
      } else {
        message.error("Failed to update offer status");
      }
    } catch {
      message.error("Error communicating with server");
    }
  };

  const handleCreatePromo = async () => {
    if (!newPromoTitle.trim()) {
      message.warning("Title is required");
      return;
    }
    try {
      const res = await authFetch("/api/v1/commerce/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPromoTitle,
          description: `Architectural promotional rule: ${newPromoTitle}`,
          promoType: newPromoType,
          discountValue: Number(newPromoValue),
          priority: 5,
          allowStacking: true,
          isExclusive: false,
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + 90 * 24 * 3600_000).toISOString(),
          isActive: true,
        }),
      });
      if (res.ok) {
        message.success("Promotion created");
        setNewPromoModal(false);
        setNewPromoTitle("");
        void fetchCommerceData();
      }
    } catch {
      message.error("Error creating promotion");
    }
  };

  return (
    <AdminPortalShell
      sectionTitle="Advanced Commerce & Marketing Hub"
      sectionSubtitle="Phases 041-050: Multi-tier cart, dynamic checkout rules, promotions engine, coupons, bidding, ads & SEO guides"
      actions={[
        {
          label: "Refresh Hub",
          icon: <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />,
          onClick: fetchCommerceData,
        },
      ]}
    >
      <div className="flex flex-col gap-6">
        {/* Hub KPI Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-teal-200 bg-teal-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Active Promotions</p>
              <p className="text-2xl font-extrabold text-teal-800 mt-1">
                {promotions.filter((p) => p.isActive).length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Stacking & priority enforced</p>
            </div>
          </Card>

          <Card className="border-amber-200 bg-amber-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Pending Offers</p>
              <p className="text-2xl font-extrabold text-amber-800 mt-1">
                {offers.filter((o) => o.status === "PENDING_REVIEW" || o.status === "COUNTER_OFFERED").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Margin floor protected</p>
            </div>
          </Card>

          <Card className="border-sky-200 bg-sky-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Live Bidding Auctions</p>
              <p className="text-2xl font-extrabold text-sky-800 mt-1">
                {auctions.filter((a) => a.status === "LIVE").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Clearance & display samples</p>
            </div>
          </Card>

          <Card className="border-purple-200 bg-purple-50/20">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase">Marketing Campaigns</p>
              <p className="text-2xl font-extrabold text-purple-800 mt-1">
                {campaigns.filter((c) => c.status === "ACTIVE").length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">UTM conversion tracked</p>
            </div>
          </Card>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 text-xs">
          {[
            { key: "promotions", label: "Promotions (043)", icon: FiPercent },
            { key: "coupons", label: "Coupons (044)", icon: FiTag },
            { key: "offers", label: "Make-an-Offer (045)", icon: FiDollarSign },
            { key: "auctions", label: "Bidding Auctions (046)", icon: FiTrendingUp },
            { key: "ads", label: "Ads & Placements (047)", icon: FiTv },
            { key: "popups", label: "Popups & Anti-Obstruction (048)", icon: FiMessageSquare },
            { key: "campaigns", label: "Campaigns & Landing (049)", icon: FiCompass },
            { key: "guides", label: "SEO & Style Guides (050)", icon: FiBookOpen },
            { key: "carts", label: "Cart & Checkout Rules (041/042)", icon: FiShoppingBag },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as typeof activeTab)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: PROMOTIONS */}
        {activeTab === "promotions" && (
          <Card
            title="Configurable Promotions & Discount Rules"
            subtitle="Percentage, fixed, volume bulk discounts, room bundle discounts, and clearance offers"
            action={
              <Button size="sm" variant="primary" onClick={() => setNewPromoModal(true)}>
                <FiPlus className="w-3.5 h-3.5 mr-1" /> New Promotion
              </Button>
            }
          >
            <DataTable<PromotionRecord>
              data={promotions}
              keyExtractor={(p) => p.id}
              columns={[
                {
                  key: "title",
                  header: "Promotion Name",
                  render: (p) => (
                    <div>
                      <span className="font-semibold text-slate-900">{p.title}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{p.description}</p>
                    </div>
                  ),
                },
                {
                  key: "promoType",
                  header: "Type",
                  render: (p) => <Badge tone="brand">{p.promoType.replace(/_/g, " ")}</Badge>,
                },
                {
                  key: "discountValue",
                  header: "Discount",
                  render: (p) => (
                    <span className="font-bold text-slate-800">
                      {p.promoType === "PERCENTAGE_DISCOUNT" || p.promoType === "FIRST_ORDER" || p.promoType === "QUANTITY_DISCOUNT"
                        ? `${p.discountValue}%`
                        : formatCurrencyUsd(p.discountValue)}
                    </span>
                  ),
                },
                {
                  key: "priority",
                  header: "Priority / Stacking",
                  render: (p) => (
                    <div className="text-xs">
                      <span className="font-mono text-slate-700">P{p.priority}</span>
                      <span className="text-slate-400 mx-1">·</span>
                      <span className={p.allowStacking ? "text-emerald-600 font-medium" : "text-slate-400"}>
                        {p.allowStacking ? "Stackable" : "Exclusive"}
                      </span>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (p) => <Badge tone={p.isActive ? "success" : "neutral"} dot>{p.isActive ? "Active" : "Paused"}</Badge>,
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 2: COUPONS */}
        {activeTab === "coupons" && (
          <Card
            title="Coupon Management & Redemption History"
            subtitle="Usage limits, customer eligibility restrictions, minimum thresholds, and redemption audit"
          >
            <DataTable<CouponRecord>
              data={coupons}
              keyExtractor={(c) => c.code}
              columns={[
                {
                  key: "code",
                  header: "Coupon Code",
                  render: (c) => (
                    <div>
                      <span className="font-mono font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                        {c.code}
                      </span>
                      <p className="text-xs text-slate-500 mt-1">{c.description}</p>
                    </div>
                  ),
                },
                {
                  key: "discount",
                  header: "Value",
                  render: (c) => (
                    <span className="font-bold text-slate-800">
                      {c.discountType === "PERCENTAGE" ? `${c.discountValue}% OFF` : `$${c.discountValue} FLAT`}
                    </span>
                  ),
                },
                {
                  key: "minPurchase",
                  header: "Min Order",
                  render: (c) => <span>{formatCurrencyUsd(c.minPurchaseAmount)}</span>,
                },
                {
                  key: "redemptions",
                  header: "Redemptions",
                  render: (c) => (
                    <span className="text-xs text-slate-700">
                      <span className="font-semibold text-slate-900">{c.currentRedemptions}</span> / {c.maxRedemptions}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (c) => <Badge tone={c.isActive ? "success" : "neutral"} dot>{c.isActive ? "Active" : "Inactive"}</Badge>,
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 3: MAKE AN OFFER */}
        {activeTab === "offers" && (
          <Card
            title="Negotiated Product Offers (Phase 045)"
            subtitle="Customer-proposed pricing, margin limits, counteroffers, and executive director approvals"
          >
            <DataTable<NegotiatedOfferRecord>
              data={offers}
              keyExtractor={(o) => o.id}
              columns={[
                {
                  key: "offerNumber",
                  header: "Offer Ref",
                  render: (o) => (
                    <div>
                      <span className="font-mono font-bold text-slate-900">{o.offerNumber}</span>
                      <p className="text-xs text-slate-500">{o.productName} (Qty: {o.quantity})</p>
                    </div>
                  ),
                },
                {
                  key: "pricing",
                  header: "Catalog vs Offer",
                  render: (o) => (
                    <div className="text-xs">
                      <div>Catalog: <span className="line-through text-slate-400">{formatCurrencyUsd(o.catalogPrice)}</span></div>
                      <div className="font-bold text-teal-800">Offered: {formatCurrencyUsd(o.customerOfferedPrice)}</div>
                      {o.counterOfferedPrice && (
                        <div className="font-medium text-amber-700">Counter: {formatCurrencyUsd(o.counterOfferedPrice)}</div>
                      )}
                    </div>
                  ),
                },
                {
                  key: "client",
                  header: "Customer",
                  render: (o) => (
                    <div className="text-xs">
                      <div className="font-medium text-slate-900">{o.customerName}</div>
                      <div className="text-slate-500">{o.customerEmail}</div>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (o) => (
                    <Badge
                      tone={
                        o.status === "ACCEPTED"
                          ? "success"
                          : o.status === "COUNTER_OFFERED"
                          ? "warning"
                          : o.status === "REJECTED"
                          ? "danger"
                          : "brand"
                      }
                      dot
                    >
                      {o.status.replace(/_/g, " ")}
                    </Badge>
                  ),
                },
                {
                  key: "actions",
                  header: "Actions",
                  align: "right",
                  render: (o) => (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedOffer(o);
                        setCounterPrice(o.counterOfferedPrice || Math.round(o.catalogPrice * 0.9));
                        setCounterNotes(o.adminNotes || "");
                      }}
                    >
                      Review Offer
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 4: BIDDING AUCTIONS */}
        {activeTab === "auctions" && (
          <Card
            title="Controlled Bidding & Clearance Auctions (Phase 046)"
            subtitle="Transparent showroom sample auctions with verified conditions, increments, and winner sign-off"
          >
            <DataTable<AuctionItemRecord>
              data={auctions}
              keyExtractor={(a) => a.id}
              columns={[
                {
                  key: "productName",
                  header: "Auction Lot",
                  render: (a) => (
                    <div className="flex items-center gap-3">
                      <img src={a.productImage} alt={a.productName} className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                      <div>
                        <span className="font-semibold text-slate-900">{a.productName}</span>
                        <p className="text-xs text-slate-500">{a.auctionCode} · {a.conditionDescription}</p>
                      </div>
                    </div>
                  ),
                },
                {
                  key: "currentLeadingBid",
                  header: "Leading Bid",
                  render: (a) => (
                    <div className="text-xs">
                      <div className="font-extrabold text-teal-800 text-sm">{formatCurrencyUsd(a.currentLeadingBid)}</div>
                      <div className="text-slate-400">Min inc: +${a.minimumBidIncrement}</div>
                    </div>
                  ),
                },
                {
                  key: "totalBidsCount",
                  header: "Bids Placed",
                  render: (a) => <span className="font-semibold text-slate-700">{a.totalBidsCount} bids</span>,
                },
                {
                  key: "status",
                  header: "Auction Status",
                  render: (a) => <Badge tone={a.status === "LIVE" ? "success" : "neutral"} dot>{a.status}</Badge>,
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 5: ADS */}
        {activeTab === "ads" && (
          <div className="space-y-6">
            <TopRibbonEditor />
            <Card
              title="Advertisement Management & Placement Engine (Phase 047)"
              subtitle="Homepage banners, category ribbons, announcement bars, promotional sliders, and CTR telemetry"
            >
            <DataTable<AdRecord>
              data={ads}
              keyExtractor={(ad) => ad.id}
              columns={[
                {
                  key: "headline",
                  header: "Ad Creative",
                  render: (ad) => (
                    <div>
                      <span className="font-bold text-slate-900">{ad.headline}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{ad.subheadline || ad.title}</p>
                      <div className="text-[11px] font-mono text-teal-700 mt-1">CTA: {ad.ctaText} → {ad.ctaUrl}</div>
                    </div>
                  ),
                },
                {
                  key: "placement",
                  header: "Placement",
                  render: (ad) => <Badge tone="info">{ad.placement.replace(/_/g, " ")}</Badge>,
                },
                {
                  key: "performance",
                  header: "CTR & Telemetry",
                  render: (ad) => {
                    const ctr = ad.impressions > 0 ? ((ad.clicks / ad.impressions) * 100).toFixed(1) : "0.0";
                    return (
                      <div className="text-xs">
                        <div>{ad.impressions.toLocaleString()} imp · {ad.clicks.toLocaleString()} clicks</div>
                        <div className="font-semibold text-emerald-700">{ctr}% CTR ({ad.conversions} orders)</div>
                      </div>
                    );
                  },
                },
                {
                  key: "status",
                  header: "Status",
                  render: (ad) => <Badge tone={ad.isActive ? "success" : "neutral"} dot>{ad.isActive ? "Active" : "Draft"}</Badge>,
                },
              ]}
            />
            </Card>
          </div>
        )}

        {/* TAB 6: POPUPS */}
        {activeTab === "popups" && (
          <Card
            title="Interactive Popup Manager with Non-Obstruction Rule (Phase 048)"
            subtitle="Strict architectural rule: Popups are hard-coded to never obstruct cart, checkout, or payment gateways"
          >
            <DataTable<PopupRecord>
              data={popups}
              keyExtractor={(p) => p.id}
              columns={[
                {
                  key: "title",
                  header: "Popup Content",
                  render: (p) => (
                    <div>
                      <span className="font-bold text-slate-900">{p.title}</span>
                      <p className="text-xs text-slate-600 mt-0.5 font-medium">{p.headline}</p>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{p.bodyText}</p>
                    </div>
                  ),
                },
                {
                  key: "rules",
                  header: "Display Location & Timing",
                  render: (p) => (
                    <div className="text-xs">
                      <div>Location: <span className="font-medium text-slate-800">{p.displayLocation}</span></div>
                      <div>Trigger: <span className="font-medium text-slate-800">{p.triggerTiming}</span></div>
                      <div className="text-emerald-700 font-semibold mt-0.5">✓ Checkout Suppressed</div>
                    </div>
                  ),
                },
                {
                  key: "frequency",
                  header: "Frequency / Dismissal",
                  render: (p) => (
                    <span className="text-xs text-slate-600">
                      {p.frequency} · {p.dismissalBehavior}
                    </span>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (p) => <Badge tone={p.isActive ? "success" : "neutral"} dot>{p.isActive ? "Live" : "Paused"}</Badge>,
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 7: CAMPAIGNS */}
        {activeTab === "campaigns" && (
          <Card
            title="Marketing Campaign Management (Phase 049)"
            subtitle="Landing pages, customer segmentation, UTM parameters, and ROI conversion reports"
          >
            <DataTable<MarketingCampaignRecord>
              data={campaigns}
              keyExtractor={(c) => c.id}
              columns={[
                {
                  key: "name",
                  header: "Campaign",
                  render: (c) => (
                    <div>
                      <span className="font-bold text-slate-900">{c.name}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{c.tagline}</p>
                      <div className="text-[11px] font-mono text-teal-700 mt-1">/{c.slug} · UTM: {c.trackingParameters.utmCampaign}</div>
                    </div>
                  ),
                },
                {
                  key: "segment",
                  header: "Target Segment",
                  render: (c) => <span className="text-xs text-slate-700">{c.targetSegment}</span>,
                },
                {
                  key: "metrics",
                  header: "Performance & ROI",
                  render: (c) => (
                    <div className="text-xs">
                      <div className="font-semibold text-slate-900">{formatCurrencyUsd(c.totalRevenue)} revenue</div>
                      <div className="text-slate-500">{c.inquiriesCount} inquiries · {c.ordersCount} orders</div>
                      <div className="text-slate-400">Budget: {formatCurrencyUsd(c.budget)}</div>
                    </div>
                  ),
                },
                {
                  key: "status",
                  header: "Status",
                  render: (c) => <Badge tone={c.status === "ACTIVE" ? "success" : "neutral"} dot>{c.status}</Badge>,
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 8: GUIDES & SEO */}
        {activeTab === "guides" && (
          <Card
            title="SEO & Architectural Content Guides (Phase 050)"
            subtitle="Style guides, material guides, furniture buying guides, maintenance articles, and sitemaps"
          >
            <DataTable<ContentGuideItem>
              data={guides}
              keyExtractor={(g) => g.id}
              columns={[
                {
                  key: "title",
                  header: "Guide Title",
                  render: (g) => (
                    <div className="flex items-center gap-3">
                      <img src={g.heroImage} alt={g.title} className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                      <div>
                        <span className="font-semibold text-slate-900">{g.title}</span>
                        <p className="text-xs text-slate-500 mt-0.5">{g.subtitle}</p>
                        <div className="text-[11px] font-mono text-teal-700 mt-1">Author: {g.author} ({g.readTimeMinutes} min read)</div>
                      </div>
                    </div>
                  ),
                },
                {
                  key: "guideType",
                  header: "Category",
                  render: (g) => <Badge tone="brand">{g.guideType.replace(/_/g, " ")}</Badge>,
                },
                {
                  key: "tags",
                  header: "Tags & Canonical",
                  render: (g) => (
                    <div className="text-xs text-slate-500">
                      <div>{g.tags.join(", ")}</div>
                      <div className="font-mono text-[10px] text-slate-400 mt-0.5">{g.canonicalUrl}</div>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        )}

        {/* TAB 9: CARTS */}
        {activeTab === "carts" && (
          <Card
            title="Shopping Cart & Saved Carts (Phase 041 & 042)"
            subtitle="Saved customer carts, multi-product classifications (regular, customized, packages, services, preorders)"
          >
            <DataTable<SavedCartRecord>
              data={savedCarts}
              keyExtractor={(c) => c.id}
              columns={[
                {
                  key: "title",
                  header: "Cart Reference",
                  render: (c) => (
                    <div>
                      <span className="font-bold text-slate-900">{c.title}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{c.id} · {new Date(c.createdAt).toLocaleDateString()}</p>
                    </div>
                  ),
                },
                {
                  key: "itemsCount",
                  header: "Items Count",
                  render: (c) => <span className="font-semibold text-slate-800">{c.items.length} items</span>,
                },
                {
                  key: "subtotal",
                  header: "Cart Total",
                  render: (c) => <span className="font-bold text-teal-800">{formatCurrencyUsd(c.subtotal)}</span>,
                },
              ]}
            />
          </Card>
        )}
      </div>

      {/* Review Offer Modal */}
      <Modal
        open={Boolean(selectedOffer)}
        onClose={() => setSelectedOffer(null)}
        title={`Review Negotiated Offer: ${selectedOffer?.offerNumber}`}
        subtitle={`${selectedOffer?.productName} for ${selectedOffer?.customerName}`}
        footer={
          <div className="flex items-center justify-between w-full">
            <Button variant="danger" onClick={() => handleOfferDecision("REJECTED")}>
              Reject Offer
            </Button>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => handleOfferDecision("COUNTER_OFFERED")}>
                Propose Counter-Offer
              </Button>
              <Button variant="primary" onClick={() => handleOfferDecision("ACCEPTED")}>
                Accept & Authorize
              </Button>
            </div>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Catalog Base Price:</span>
              <span className="font-bold text-slate-800">{formatCurrencyUsd(selectedOffer?.catalogPrice)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Customer Offered Price:</span>
              <span className="font-bold text-teal-800">{formatCurrencyUsd(selectedOffer?.customerOfferedPrice)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Minimum Margin Floor:</span>
              <span className="font-mono text-slate-600">{formatCurrencyUsd(selectedOffer?.minimumMarginFloor)}</span>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Counter-Offer Price (USD)</label>
            <input
              type="number"
              value={counterPrice}
              onChange={(e) => setCounterPrice(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Director Negotiation Notes</label>
            <textarea
              rows={3}
              value={counterNotes}
              onChange={(e) => setCounterNotes(e.target.value)}
              placeholder="e.g., Valid for contract signed within 48 hours with 50% deposit..."
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      </Modal>

      {/* New Promotion Modal */}
      <Modal
        open={newPromoModal}
        onClose={() => setNewPromoModal(false)}
        title="Create New Promotional Rule"
        subtitle="Configure discount rates, quantity rules, and eligibility priority"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" onClick={() => setNewPromoModal(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleCreatePromo}>Launch Promotion</Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Promotion Title</label>
            <input
              type="text"
              value={newPromoTitle}
              onChange={(e) => setNewPromoTitle(e.target.value)}
              placeholder="e.g., Architectural Spring Suite Advantage"
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Promotion Type</label>
            <select
              value={newPromoType}
              onChange={(e) => setNewPromoType(e.target.value as PromotionRecord["promoType"])}
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            >
              <option value="PERCENTAGE_DISCOUNT">Percentage Discount (%)</option>
              <option value="FIXED_DISCOUNT">Fixed Discount ($)</option>
              <option value="FREE_DELIVERY">Free Delivery</option>
              <option value="QUANTITY_DISCOUNT">Volume / Quantity Discount</option>
              <option value="BUNDLE_DISCOUNT">Room Bundle Discount</option>
              <option value="FIRST_ORDER">First Order Welcome Privilege</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Discount Value (% or USD)</label>
            <input
              type="number"
              value={newPromoValue}
              onChange={(e) => setNewPromoValue(Number(e.target.value))}
              className="w-full p-2.5 rounded-xl border border-slate-200 bg-white"
            />
          </div>
        </div>
      </Modal>
    </AdminPortalShell>
  );
}
