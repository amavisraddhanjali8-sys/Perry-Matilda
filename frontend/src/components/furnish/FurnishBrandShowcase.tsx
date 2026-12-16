import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import AxiosConfig from "../../Context/AxiosConfig";
import { useFurniture } from "../../Context/useFurniture";
import { BrandLogo } from "../BrandLogo";
import {
  buildLiveUnifiedItems,
  normalizeDesignerStudio,
  resolveUnifiedItemBrand,
} from "../../data/platformTaxonomy";
import { listAllUnifiedProducts } from "../../../../shared/unifiedProductTypes";
import { ACCESSORY_BRAND_LOGO_PRESETS } from "../../../../shared/productCatalogHelpers";
import {
  BRANDS_RIBBON_UPDATED_EVENT,
  DEFAULT_PARTNERS,
  DEFAULT_PARTNERS_RIBBON_SPEED,
  clampRibbonSpeed,
  sanitizeAboutImage,
  type PartnerItem,
} from "../../../../shared/aboutContentHelpers";

interface BrandShowcaseItem {
  key: string;
  name: string;
  subtitle: string;
  href: string;
  productCount: number;
  logo?: string;
  isHouseBrand?: boolean;
}

const MIN_LOOP_ITEMS = 10;

function normalizeBrandKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function isHouseBrandName(name: string): boolean {
  return normalizeBrandKey(name).startsWith("perry matilda");
}

function findPresetLogo(name: string): string | undefined {
  const key = normalizeBrandKey(name);
  if (!key) return undefined;

  for (const preset of ACCESSORY_BRAND_LOGO_PRESETS) {
    const pKey = normalizeBrandKey(preset.brandName);
    if (key === pKey || key.startsWith(`${pKey} `) || pKey.startsWith(`${key} `)) {
      return preset.url;
    }
  }
  return undefined;
}

function partnerMatchesKey(partnerName: string, existingKey: string): boolean {
  const pKey = normalizeBrandKey(partnerName);
  if (!pKey || !existingKey) return false;
  if (pKey === existingKey) return true;
  const pFirst = pKey.split(" ")[0];
  const eFirst = existingKey.split(" ")[0];
  return pFirst.length >= 5 && pFirst === eFirst;
}

function formatBrandSubtitle(count: number, categories: Set<string>): string {
  const countLabel = `${count} ${count === 1 ? "Product" : "Products"}`;
  if (categories.size === 1) {
    const onlyCat = Array.from(categories)[0];
    if (onlyCat) return `${countLabel} · ${onlyCat}`;
  }
  return countLabel;
}

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function EditorialBrandWordmark({ name }: { name: string }) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const variant = hashString(normalizeBrandKey(name)) % 4;

  if (words.length >= 2) {
    const lead = words.slice(0, -1).join(" ");
    const tail = words[words.length - 1];
    const preferStacked = name.trim().length > 13;

    if (!preferStacked && variant === 0) {
      return (
        <span className="inline-flex items-baseline gap-2.5 text-2xl sm:text-3xl lg:text-[34px] tracking-[0.14em] uppercase text-slate-900 group-hover:text-[#0e4b5d] transition-colors whitespace-nowrap">
          <span className="font-extrabold">{lead}</span>
          <span className="font-normal text-[#0e4b5d]">{tail}</span>
        </span>
      );
    }

    if (!preferStacked && variant === 1) {
      return (
        <span className="font-serif text-[28px] sm:text-[34px] lg:text-[40px] font-semibold tracking-[0.05em] text-slate-900 group-hover:text-[#0e4b5d] transition-colors whitespace-nowrap">
          {lead} <span className="italic font-normal text-slate-600">{tail}</span>
        </span>
      );
    }

    return (
      <span className="inline-flex flex-col items-center leading-none whitespace-nowrap">
        <span className="text-2xl sm:text-[30px] lg:text-[34px] font-extrabold tracking-[0.16em] uppercase text-slate-900 group-hover:text-[#0e4b5d] transition-colors">
          {lead}
        </span>
        <span className="text-xs sm:text-[13px] font-bold tracking-[0.3em] uppercase text-teal-800/85 mt-1.5">
          {tail}
        </span>
      </span>
    );
  }

  if (variant === 2) {
    return (
      <span className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-semibold tracking-[0.18em] uppercase text-slate-900 group-hover:text-[#0e4b5d] transition-colors whitespace-nowrap">
        {name}
      </span>
    );
  }

  return (
    <span className="inline-flex items-baseline text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-[0.18em] uppercase text-slate-900 group-hover:text-[#0e4b5d] transition-colors whitespace-nowrap">
      <span>{name}</span>
      <span className="text-[#0e4b5d] tracking-normal">.</span>
    </span>
  );
}

function BrandCard({
  brand,
  decorative,
  failedLogo,
  onLogoError,
}: {
  brand: BrandShowcaseItem;
  decorative: boolean;
  failedLogo: boolean;
  onLogoError: (key: string) => void;
}) {
  const showLogoImg = Boolean(brand.logo) && !failedLogo;

  return (
    <Link
      to={brand.href}
      tabIndex={decorative ? -1 : undefined}
      aria-label={decorative ? undefined : `Shop ${brand.name} — ${brand.subtitle}`}
      className="min-w-[200px] sm:min-w-[240px] shrink-0 bg-transparent border-0 shadow-none px-3 sm:px-5 py-2 flex flex-col items-center justify-center gap-2.5 no-underline group rounded-lg transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0e4b5d]"
    >
      <div className="h-16 sm:h-20 lg:h-[90px] flex items-center justify-center">
        {brand.isHouseBrand && !showLogoImg ? (
          <BrandLogo
            variant="full"
            className="h-16 sm:h-20 lg:h-[88px] w-auto max-w-[250px] sm:max-w-[300px] transition-transform duration-200 group-hover:scale-[1.04]"
            label={decorative ? "" : brand.name}
          />
        ) : showLogoImg ? (
          <img
            src={brand.logo}
            alt={decorative ? "" : brand.name}
            loading="eager"
            decoding="async"
            draggable={false}
            referrerPolicy="no-referrer"
            onError={() => onLogoError(brand.key)}
            className="h-14 sm:h-[72px] lg:h-[84px] w-auto max-w-[270px] sm:max-w-[340px] lg:max-w-[390px] object-contain mix-blend-multiply opacity-90 group-hover:opacity-100 transition-all duration-200 group-hover:scale-[1.04]"
          />
        ) : (
          <EditorialBrandWordmark name={brand.name} />
        )}
      </div>

      <span className="text-xs font-medium text-slate-500 group-hover:text-[#0e4b5d] transition-colors whitespace-nowrap">
        {brand.subtitle}
      </span>
    </Link>
  );
}

export default function FurnishBrandShowcase() {
  const { products, designProducts, unifiedVersion } = useFurniture();
  const [cmsPartners, setCmsPartners] = useState<PartnerItem[]>(DEFAULT_PARTNERS);
  const [ribbonSpeed, setRibbonSpeed] = useState<number>(DEFAULT_PARTNERS_RIBBON_SPEED);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const primaryGroupRef = useRef<HTMLDivElement | null>(null);
  const cloneGroupRef = useRef<HTMLDivElement | null>(null);

  const posRef = useRef(0);
  const lastWrittenScrollRef = useRef(0);
  const velocityRef = useRef(0);
  const isHoveredRef = useRef(false);
  const isFocusedRef = useRef(false);
  const isTouchingRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const speedRef = useRef(DEFAULT_PARTNERS_RIBBON_SPEED);

  useEffect(() => {
    reducedMotionRef.current = prefersReducedMotion;
  }, [prefersReducedMotion]);

  useEffect(() => {
    speedRef.current = clampRibbonSpeed(ribbonSpeed, DEFAULT_PARTNERS_RIBBON_SPEED);
  }, [ribbonSpeed]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    let active = true;
    const loadPartners = async () => {
      try {
        const res = await AxiosConfig.get<{
          data?: Partial<PartnerItem>[];
          partners?: Partial<PartnerItem>[];
          partnersRibbonSpeed?: number;
        }>("/about/partners", { headers: { "x-no-cache": "true" } });
        if (!active || !res.data) return;

        if (typeof res.data.partnersRibbonSpeed === "number") {
          setRibbonSpeed(res.data.partnersRibbonSpeed);
        }
        const rawList = Array.isArray(res.data.data)
          ? res.data.data
          : Array.isArray(res.data.partners)
          ? res.data.partners
          : [];
        if (rawList.length > 0) {
          const valid = rawList
            .map((p, idx) => ({
              id: String(p.id || `partner-${idx}`),
              name: String(p.name || "").trim(),
              category: String(p.category || "Authorized Brand").trim(),
              description: String(p.description || "").trim(),
              logo: sanitizeAboutImage(String(p.logo || ""), ""),
              scale: typeof p.scale === "number" ? p.scale : 1,
            }))
            .filter((p) => p.name.length > 0);
          if (valid.length > 0) {
            setCmsPartners(valid);
          }
        }
      } catch {
        // Retain DEFAULT_PARTNERS when CMS content is unavailable
      }
    };
    void loadPartners();
    const handleUpdated = () => {
      void loadPartners();
    };
    window.addEventListener(BRANDS_RIBBON_UPDATED_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(BRANDS_RIBBON_UPDATED_EVENT, handleUpdated);
    };
  }, []);

  const brands = useMemo<BrandShowcaseItem[]>(() => {
    void unifiedVersion;
    const allItems = buildLiveUnifiedItems(products, designProducts);
    const unifiedRecords = listAllUnifiedProducts(products, designProducts);
    const unifiedMap = new Map(unifiedRecords.map((u) => [u.id.toLowerCase(), u]));

    type Bucket = { name: string; count: number; categories: Set<string> };
    const brandBuckets = new Map<string, Bucket>();
    const studioBuckets = new Map<string, Bucket>();

    const record = (map: Map<string, Bucket>, rawName: string, category: string) => {
      const cleanName = rawName.trim();
      const key = normalizeBrandKey(cleanName);
      if (!key) return;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        if (category) existing.categories.add(category);
      } else {
        map.set(key, {
          name: cleanName,
          count: 1,
          categories: category ? new Set([category]) : new Set(),
        });
      }
    };

    for (const item of allItems) {
      const lookupId =
        item.department === "architectural"
          ? String(item.numericId || item.id.replace(/^arch-/, ""))
          : String(item.rawFurniture?.id || item.id.replace(/^furn-/, ""));
      const uRecord =
        unifiedMap.get(lookupId.toLowerCase()) || unifiedMap.get(item.id.toLowerCase());

      const brandName = resolveUnifiedItemBrand(item, uRecord?.brand);
      const catLabel = item.category?.trim() || "";
      record(brandBuckets, brandName, catLabel);

      const studioName = normalizeDesignerStudio(item.rawFurniture?.designer);
      if (studioName && normalizeBrandKey(studioName) !== normalizeBrandKey(brandName)) {
        record(studioBuckets, studioName, catLabel);
      }
    }

    const entries: BrandShowcaseItem[] = [];
    const entryByKey = new Map<string, BrandShowcaseItem>();

    const sortedBrands = Array.from(brandBuckets.entries()).sort((a, b) => {
      const aHouse = isHouseBrandName(a[1].name) ? 1 : 0;
      const bHouse = isHouseBrandName(b[1].name) ? 1 : 0;
      if (aHouse !== bHouse) return bHouse - aHouse;
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      return a[1].name.localeCompare(b[1].name);
    });

    for (const [key, bucket] of sortedBrands) {
      const entry: BrandShowcaseItem = {
        key,
        name: bucket.name,
        subtitle: formatBrandSubtitle(bucket.count, bucket.categories),
        href: `/shop?brand=${encodeURIComponent(bucket.name)}`,
        productCount: bucket.count,
        logo: findPresetLogo(bucket.name),
        isHouseBrand: isHouseBrandName(bucket.name),
      };
      entries.push(entry);
      entryByKey.set(key, entry);
    }

    const sortedStudios = Array.from(studioBuckets.entries()).sort((a, b) => {
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      return a[1].name.localeCompare(b[1].name);
    });

    for (const [key, bucket] of sortedStudios) {
      if (entryByKey.has(key)) continue;
      const entry: BrandShowcaseItem = {
        key,
        name: bucket.name,
        subtitle: formatBrandSubtitle(bucket.count, bucket.categories),
        href: `/shop?brand=${encodeURIComponent(bucket.name)}`,
        productCount: bucket.count,
        logo: findPresetLogo(bucket.name),
      };
      entries.push(entry);
      entryByKey.set(key, entry);
    }

    for (const partner of cmsPartners) {
      const pName = partner.name.trim();
      const pKey = normalizeBrandKey(pName);
      if (!pKey) continue;
      const safeLogo = sanitizeAboutImage(partner.logo, "") || findPresetLogo(pName);

      const matchedEntry = entries.find((e) => partnerMatchesKey(pName, e.key));
      if (matchedEntry) {
        if (!matchedEntry.logo && safeLogo) {
          matchedEntry.logo = safeLogo;
        }
        continue;
      }

      const entry: BrandShowcaseItem = {
        key: pKey,
        name: pName,
        subtitle: partner.category?.trim() || "Authorized Partner",
        href: "/products",
        productCount: 0,
        logo: safeLogo,
      };
      entries.push(entry);
      entryByKey.set(pKey, entry);
    }

    return entries;
  }, [cmsPartners, designProducts, products, unifiedVersion]);

  // Repeat the sequence when the brand list is short so the infinite loop covers ultrawide screens seamlessly
  const loopBrands = useMemo(() => {
    if (brands.length === 0) return [];
    const repeatCount = Math.max(1, Math.ceil(MIN_LOOP_ITEMS / brands.length));
    const expanded: Array<{ brand: BrandShowcaseItem; instanceId: string; isPrimary: boolean }> = [];
    for (let r = 0; r < repeatCount; r += 1) {
      for (const brand of brands) {
        expanded.push({
          brand,
          instanceId: `${r}-${brand.key}`,
          isPrimary: r === 0,
        });
      }
    }
    return expanded;
  }, [brands]);

  const handleLogoError = useCallback((key: string) => {
    setFailedLogos((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || loopBrands.length === 0) return;

    posRef.current = viewport.scrollLeft;
    lastWrittenScrollRef.current = viewport.scrollLeft;

    let rafId = 0;
    let lastTime: number | null = null;

    const getLoopWidth = (): number => {
      const primary = primaryGroupRef.current;
      const clone = cloneGroupRef.current;
      if (primary && clone && clone.offsetLeft > primary.offsetLeft) {
        return clone.offsetLeft - primary.offsetLeft;
      }
      return primary?.offsetWidth ?? 0;
    };

    const tick = (now: number) => {
      const dt = lastTime === null ? 0 : Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const loopWidth = getLoopWidth();
      if (loopWidth > 0) {
        // Respect manual trackpad or touch scrolling whenever the user moved the strip directly
        const externalDelta = Math.abs(viewport.scrollLeft - lastWrittenScrollRef.current);
        if (externalDelta > 1.5) {
          posRef.current = viewport.scrollLeft;
          lastWrittenScrollRef.current = viewport.scrollLeft;
        }

        const shouldAutoGlide =
          !isHoveredRef.current &&
          !isFocusedRef.current &&
          !isTouchingRef.current &&
          !reducedMotionRef.current &&
          !document.hidden;

        const targetVelocity = shouldAutoGlide ? speedRef.current : 0;
        const easeFactor = 1 - Math.exp(-8 * dt);
        velocityRef.current += (targetVelocity - velocityRef.current) * easeFactor;
        if (Math.abs(velocityRef.current) < 0.08 && targetVelocity === 0) {
          velocityRef.current = 0;
        }

        const delta = isTouchingRef.current ? 0 : velocityRef.current * dt;

        if (Math.abs(delta) > 0.001) {
          posRef.current = ((posRef.current + delta) % loopWidth + loopWidth) % loopWidth;
          viewport.scrollLeft = posRef.current;
          lastWrittenScrollRef.current = viewport.scrollLeft;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [loopBrands.length]);

  if (brands.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="home-brands-heading"
      data-brands-ribbon-speed={clampRibbonSpeed(ribbonSpeed, DEFAULT_PARTNERS_RIBBON_SPEED)}
      className="w-full bg-[#f8fafc] border-y border-slate-200/75 py-10 sm:py-14"
    >
      <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-12 mb-7 sm:mb-9">
        <span className="text-[10px] sm:text-xs font-bold text-teal-800 uppercase tracking-widest">
          Curated Makers &amp; Partners
        </span>
        <h2
          id="home-brands-heading"
          className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight mt-0.5 m-0 text-balance"
        >
          Brands We Sell
        </h2>
      </div>

      <div
        className="relative w-full"
        onMouseEnter={() => {
          isHoveredRef.current = true;
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false;
        }}
        onFocusCapture={() => {
          isFocusedRef.current = true;
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            isFocusedRef.current = false;
          }
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 lg:w-28 bg-gradient-to-r from-[#f8fafc] to-transparent z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 lg:w-28 bg-gradient-to-l from-[#f8fafc] to-transparent z-10"
        />

        <div
          ref={viewportRef}
          role="region"
          aria-roledescription="carousel"
          aria-label="Brands we sell"
          onTouchStart={() => {
            isTouchingRef.current = true;
          }}
          onTouchEnd={() => {
            isTouchingRef.current = false;
          }}
          onTouchCancel={() => {
            isTouchingRef.current = false;
          }}
          className="brands-marquee-viewport overflow-x-auto overflow-y-hidden w-full py-2"
        >
          <div className="relative flex w-max gap-10 sm:gap-14 lg:gap-16 px-6 sm:px-10 lg:px-14">
            <div ref={primaryGroupRef} className="flex shrink-0 items-center gap-10 sm:gap-14 lg:gap-16">
              {loopBrands.map(({ brand, instanceId, isPrimary }) => (
                <BrandCard
                  key={`a-${instanceId}`}
                  brand={brand}
                  decorative={!isPrimary}
                  failedLogo={Boolean(failedLogos[brand.key])}
                  onLogoError={handleLogoError}
                />
              ))}
            </div>

            <div
              ref={cloneGroupRef}
              aria-hidden="true"
              className="flex shrink-0 items-center gap-10 sm:gap-14 lg:gap-16"
            >
              {loopBrands.map(({ brand, instanceId }) => (
                <BrandCard
                  key={`b-${instanceId}`}
                  brand={brand}
                  decorative
                  failedLogo={Boolean(failedLogos[brand.key])}
                  onLogoError={handleLogoError}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
