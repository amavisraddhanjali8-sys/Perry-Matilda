export type CurrencyCode = "LKR" | "USD" | "EUR" | "GBP" | "AUD" | "AED";

export interface CurrencyConfig {
  code: CurrencyCode;
  label: string;
  symbol: string;
  ratePerUsd: number;
  decimals: number;
}

export const DEFAULT_CURRENCY: CurrencyCode = "LKR";
export const LKR_RATE_PER_USD = 308.0;

export const CURRENCY_CONFIGS: Record<CurrencyCode, CurrencyConfig> = {
  LKR: {
    code: "LKR",
    label: "Sri Lankan Rupee (LKR)",
    symbol: "LKR",
    ratePerUsd: LKR_RATE_PER_USD,
    decimals: 0,
  },
  USD: {
    code: "USD",
    label: "US Dollar ($)",
    symbol: "$",
    ratePerUsd: 1.0,
    decimals: 2,
  },
  EUR: {
    code: "EUR",
    label: "Euro (€)",
    symbol: "€",
    ratePerUsd: 0.92,
    decimals: 2,
  },
  GBP: {
    code: "GBP",
    label: "British Pound (£)",
    symbol: "£",
    ratePerUsd: 0.79,
    decimals: 2,
  },
  AUD: {
    code: "AUD",
    label: "Australian Dollar (A$)",
    symbol: "A$",
    ratePerUsd: 1.54,
    decimals: 2,
  },
  AED: {
    code: "AED",
    label: "UAE Dirham (AED)",
    symbol: "AED",
    ratePerUsd: 3.67,
    decimals: 2,
  },
};

export const SUPPORTED_CURRENCY_CODES: CurrencyCode[] = [
  "LKR",
  "USD",
  "EUR",
  "GBP",
  "AUD",
  "AED",
];

export function normalizeCurrency(raw?: string | null): CurrencyCode {
  if (!raw) return DEFAULT_CURRENCY;
  const upper = raw.trim().toUpperCase() as CurrencyCode;
  if (upper in CURRENCY_CONFIGS) {
    return upper;
  }
  return DEFAULT_CURRENCY;
}

export function convertPrice(
  amount: number,
  targetCurrency: CurrencyCode = DEFAULT_CURRENCY,
  sourceCurrency: CurrencyCode = "USD"
): number {
  if (typeof amount !== "number" || isNaN(amount) || amount <= 0) return 0;
  const srcConfig = CURRENCY_CONFIGS[sourceCurrency] || CURRENCY_CONFIGS.USD;
  const dstConfig = CURRENCY_CONFIGS[targetCurrency] || CURRENCY_CONFIGS.LKR;

  // convert to USD first then to target
  const inUsd = amount / srcConfig.ratePerUsd;
  const inTarget = inUsd * dstConfig.ratePerUsd;

  return dstConfig.decimals === 0 ? Math.round(inTarget) : Number(inTarget.toFixed(dstConfig.decimals));
}

export function formatPrice(
  amount: number,
  currency: CurrencyCode = DEFAULT_CURRENCY,
  sourceCurrency: CurrencyCode = "USD"
): string {
  if (typeof amount !== "number" || isNaN(amount) || amount < 0) return "LKR 0";
  const cfg = CURRENCY_CONFIGS[currency] || CURRENCY_CONFIGS.LKR;
  const converted = convertPrice(amount, currency, sourceCurrency);

  const formattedNum =
    cfg.decimals === 0
      ? Math.round(converted).toLocaleString("en-US")
      : converted.toLocaleString("en-US", {
          minimumFractionDigits: cfg.decimals,
          maximumFractionDigits: cfg.decimals,
        });

  if (currency === "USD") return `$${formattedNum}`;
  if (currency === "EUR") return `€${formattedNum}`;
  if (currency === "GBP") return `£${formattedNum}`;
  if (currency === "AUD") return `A$${formattedNum}`;
  if (currency === "AED") return `AED ${formattedNum}`;
  return `LKR ${formattedNum}`;
}

export interface MoneyAmount {
  amount: number;
  currency: CurrencyCode;
}

/**
 * Safely converts an amount ONLY when sourceCurrency !== targetCurrency.
 * Prevents double-conversion bugs (e.g. multiplying an LKR amount by 308).
 */
export function convertCurrencyAmount(
  amount: number,
  sourceCurrency: CurrencyCode | string | null | undefined,
  targetCurrency: CurrencyCode | string | null | undefined
): number {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  const src = normalizeCurrency(sourceCurrency);
  const dst = normalizeCurrency(targetCurrency);
  if (src === dst) {
    const decimals = (CURRENCY_CONFIGS[dst] || CURRENCY_CONFIGS.LKR).decimals;
    return decimals === 0 ? Math.round(num) : Number(num.toFixed(decimals));
  }
  if (num === 0) return 0;
  const sign = num < 0 ? -1 : 1;
  return sign * convertPrice(Math.abs(num), dst, src);
}

/**
 * Formats an explicit currency-tagged amount directly in targetCurrency (default LKR)
 * without assuming USD when the record is already tagged in LKR.
 */
export function formatCurrencyAmount(
  amount: number | string | null | undefined,
  sourceCurrency: CurrencyCode | string | null | undefined = "LKR",
  targetCurrency: CurrencyCode | string | null | undefined = DEFAULT_CURRENCY
): string {
  const num = Number(amount ?? 0);
  const safeNum = Number.isFinite(num) ? num : 0;
  const dst = normalizeCurrency(targetCurrency);
  const src = normalizeCurrency(sourceCurrency);
  const converted = convertCurrencyAmount(safeNum, src, dst);
  const cfg = CURRENCY_CONFIGS[dst] || CURRENCY_CONFIGS.LKR;
  const absFormatted =
    cfg.decimals === 0
      ? Math.round(Math.abs(converted)).toLocaleString("en-US")
      : Math.abs(converted).toLocaleString("en-US", {
          minimumFractionDigits: cfg.decimals,
          maximumFractionDigits: cfg.decimals,
        });
  const prefix = converted < 0 ? "-" : "";
  if (dst === "USD") return `${prefix}$${absFormatted}`;
  if (dst === "EUR") return `${prefix}€${absFormatted}`;
  if (dst === "GBP") return `${prefix}£${absFormatted}`;
  if (dst === "AUD") return `${prefix}A$${absFormatted}`;
  if (dst === "AED") return `${prefix}AED ${absFormatted}`;
  return `${prefix}LKR ${absFormatted}`;
}

export function formatLkr(amountInLkr: number): string {
  if (typeof amountInLkr !== "number" || isNaN(amountInLkr) || amountInLkr === 0) {
    return "LKR 0";
  }
  const sign = amountInLkr < 0 ? "-" : "";
  return `${sign}LKR ${Math.round(Math.abs(amountInLkr)).toLocaleString("en-US")}`;
}

export function calculateDiscountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.max(1, Math.round(((originalPrice - price) / originalPrice) * 100));
}
