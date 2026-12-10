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

export function formatLkr(amountInLkr: number): string {
  if (typeof amountInLkr !== "number" || isNaN(amountInLkr) || amountInLkr <= 0) {
    return "LKR 0";
  }
  return `LKR ${Math.round(amountInLkr).toLocaleString("en-US")}`;
}

export function calculateDiscountPercent(price: number, originalPrice?: number): number {
  if (!originalPrice || originalPrice <= price) return 0;
  return Math.max(1, Math.round(((originalPrice - price) / originalPrice) * 100));
}
