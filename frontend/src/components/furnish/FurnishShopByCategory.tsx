import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import { FiArrowRight, FiPlus, FiSliders } from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { useFurniture } from "../../Context/useFurniture";
import { isOperatorRole } from "../../../../shared/roleHelpers";
import { uploadCategoryImageFile } from "../../utils/productMediaUpload";
import CategoryCard from "../CategoryCard";
import CategoryEditorModal from "../CategoryEditorModal";
import {
  CATEGORIES_UPDATED_EVENT,
  DEFAULT_PRODUCT_LANDING_CMS,
  normalizeProductLandingCms,
  sanitizeCategoryUrl,
  type ProductCategory,
  type ProductLandingCms,
} from "../../../../shared/productCatalogHelpers";

export default function FurnishShopByCategory() {
  const { message } = AntdApp.useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const isOperator = isOperatorRole(user?.role);
  const { categories, refreshCategories } = useFurniture();

  const [landingCms, setLandingCms] = useState<ProductLandingCms>(DEFAULT_PRODUCT_LANDING_CMS);
  const [uploadingCategoryId, setUploadingCategoryId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);

  const loadLandingCms = useCallback(async () => {
    try {
      const res = await AxiosConfig.get("/products/cms", {
        headers: { "x-no-cache": "true" },
      });
      const rawLanding = res.data?.landing ?? res.data?.data;
      if (rawLanding) {
        setLandingCms(normalizeProductLandingCms(rawLanding));
      }
    } catch {
      // Keep default CMS heading and column configuration
    }
  }, []);

  useEffect(() => {
    void loadLandingCms();
    const onUpdated = () => {
      void loadLandingCms();
    };
    window.addEventListener(CATEGORIES_UPDATED_EVENT, onUpdated);
    return () => {
      window.removeEventListener(CATEGORIES_UPDATED_EVENT, onUpdated);
    };
  }, [loadLandingCms]);

  const visibleCategories = useMemo(() => {
    const sorted = [...categories].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    return isOperator ? sorted : sorted.filter((cat) => cat.isActive !== false);
  }, [categories, isOperator]);

  const handlePrimaryClick = (cat: ProductCategory) => {
    const safe = sanitizeCategoryUrl(cat.ctaUrl);
    if (!safe) {
      navigate(`/categories/${encodeURIComponent(cat.slug)}`);
      return;
    }
    if (safe.startsWith("/") && !safe.startsWith("//")) {
      navigate(safe);
      return;
    }
    window.location.assign(safe);
  };

  const handleQuickUploadImage = async (cat: ProductCategory, file: File) => {
    setUploadingCategoryId(cat.CategoryID);
    try {
      const url = await uploadCategoryImageFile(file);
      await AxiosConfig.put(`/products/categories/${encodeURIComponent(cat.CategoryID)}`, {
        coverImage: url,
      });
      window.dispatchEvent(new Event("innovista-api-cache-clear"));
      window.dispatchEvent(new Event(CATEGORIES_UPDATED_EVENT));
      await refreshCategories();
      message.success(`Updated cover photo for "${cat.name}".`);
    } catch (err) {
      message.error((err as Error).message || "Could not update category image.");
    } finally {
      setUploadingCategoryId(null);
    }
  };

  if (visibleCategories.length === 0 && !isOperator) {
    return null;
  }

  const headingText = landingCms.categoriesHeading?.trim() || "Shop by Category";
  const useThreeCols = landingCms.gridColumns === 3 && visibleCategories.length >= 3;

  return (
    <section
      aria-labelledby="home-shop-by-category-heading"
      className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-10 sm:py-14 bg-white"
    >
      {/* Header Row matching reference SHOP BY CATEGORY aesthetic */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 sm:pb-6">
        <h2
          id="home-shop-by-category-heading"
          className="text-2xl sm:text-3xl lg:text-[32px] font-extrabold tracking-[0.04em] text-neutral-950 uppercase leading-tight m-0 text-balance"
        >
          {headingText}
        </h2>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-800 hover:text-neutral-950 hover:underline underline-offset-4 no-underline whitespace-nowrap shrink-0"
          >
            <span>View All</span>
            <FiArrowRight className="text-xs" />
          </Link>

          {isOperator && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingCategory(null);
                  setEditorOpen(true);
                }}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-none bg-[#0e4b5d] hover:bg-neutral-950 text-white text-xs font-bold tracking-wide border-0 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              >
                <FiPlus className="text-xs" />
                <span>Add Category</span>
              </button>
              <Link
                to="/ProductCategoriesAdmin?tab=categories"
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-neutral-900 text-xs font-bold tracking-wide no-underline transition-colors whitespace-nowrap shrink-0"
              >
                <FiSliders className="text-xs" />
                <span>Manage</span>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Sharp-Cornered Full-Bleed Editorial Category Tiles Grid */}
      {visibleCategories.length > 0 ? (
        <div
          className={`grid grid-cols-1 md:grid-cols-2 ${
            useThreeCols ? "lg:grid-cols-3" : ""
          } gap-5 sm:gap-6 lg:gap-7`}
        >
          {visibleCategories.map((cat) => (
            <CategoryCard
              key={cat.CategoryID}
              category={cat}
              variant="editorial"
              showDetails={false}
              isOperator={isOperator}
              uploading={uploadingCategoryId === cat.CategoryID}
              onPrimaryClick={handlePrimaryClick}
              onQuickUploadImage={(c, file) => void handleQuickUploadImage(c, file)}
              onEdit={(c) => {
                setEditingCategory(c);
                setEditorOpen(true);
              }}
            />
          ))}
        </div>
      ) : (
        <div className="border border-neutral-200 bg-neutral-50/50 py-12 px-6 text-center space-y-3">
          <p className="text-sm text-neutral-600 m-0">
            No categories have been created yet.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingCategory(null);
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-bold uppercase tracking-wider border-0 cursor-pointer transition-colors"
          >
            <FiPlus className="text-sm" />
            <span>Add First Category</span>
          </button>
        </div>
      )}

      {/* Inline Operator Editor Modal */}
      {isOperator && (
        <CategoryEditorModal
          open={editorOpen}
          onClose={() => {
            setEditorOpen(false);
            setEditingCategory(null);
          }}
          category={editingCategory}
          allCategories={categories}
          defaultHeroTheme={landingCms.heroTheme}
          onSaved={() => {
            void refreshCategories();
            void loadLandingCms();
          }}
        />
      )}
    </section>
  );
}
