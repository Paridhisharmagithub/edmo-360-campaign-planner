export const INDIAN_LOCALE = "en-IN";

export function formatNumber(value: number) {
  return value.toLocaleString(INDIAN_LOCALE);
}

export function formatMoney(cents: number) {
  return new Intl.NumberFormat(INDIAN_LOCALE, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

export function formatDate(value: string | Date, timeZone?: string) {
  return new Date(value).toLocaleDateString(INDIAN_LOCALE, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(timeZone ? { timeZone } : {}),
  });
}

export function formatDateTime(value: string | Date, timeZone?: string) {
  return new Date(value).toLocaleString(INDIAN_LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
    ...(timeZone ? { timeZone } : {}),
  });
}
