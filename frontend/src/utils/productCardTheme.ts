import { useState, useEffect, useCallback } from "react";

export interface ProductCardTheme {
  transparentSurface?: boolean;
  cardBg: string;
  cardBorder: string;
  dealBg: string;
  dealBorder: string;
  buttonBg: string;
  buttonText: string;
  priceColor: string;
  parcelColor: string;
  giftColor: string;
  discountBadgeBg?: string;
}

export const DEFAULT_PRODUCT_CARD_THEME: ProductCardTheme = {
  transparentSurface: true,
  cardBg: "#ffffff",
  cardBorder: "#e2e8f0",
  dealBg: "#fffdf5",
  dealBorder: "#f59e0b",
  buttonBg: "#0e4b5d",
  buttonText: "#ffffff",
  priceColor: "#0f172a",
  parcelColor: "#10b981",
  giftColor: "#2563eb",
  discountBadgeBg: "#ef4444",
};

const STORAGE_KEY = "furnish_product_card_theme";
const EVENT_NAME = "furnish_card_theme_updated";

export function getStoredCardTheme(): ProductCardTheme {
  if (typeof window === "undefined") return DEFAULT_PRODUCT_CARD_THEME;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PRODUCT_CARD_THEME;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PRODUCT_CARD_THEME, ...parsed };
  } catch {
    return DEFAULT_PRODUCT_CARD_THEME;
  }
}

export function saveStoredCardTheme(theme: Partial<ProductCardTheme>): ProductCardTheme {
  const next = { ...getStoredCardTheme(), ...theme };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
  } catch {
    // ignore
  }
  return next;
}

export function resetStoredCardTheme(): ProductCardTheme {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: DEFAULT_PRODUCT_CARD_THEME }));
  } catch {
    // ignore
  }
  return DEFAULT_PRODUCT_CARD_THEME;
}

export function useProductCardTheme() {
  const [theme, setThemeState] = useState<ProductCardTheme>(getStoredCardTheme);

  useEffect(() => {
    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<ProductCardTheme>;
      if (custom.detail) {
        setThemeState(custom.detail);
      } else {
        setThemeState(getStoredCardTheme());
      }
    };

    window.addEventListener(EVENT_NAME, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(EVENT_NAME, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const updateTheme = useCallback((next: Partial<ProductCardTheme>) => {
    const saved = saveStoredCardTheme(next);
    setThemeState(saved);
  }, []);

  const resetTheme = useCallback(() => {
    const reset = resetStoredCardTheme();
    setThemeState(reset);
  }, []);

  return { theme, updateTheme, resetTheme };
}
