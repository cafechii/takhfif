import crypto from "crypto";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatToman(amount: number): string {
  const formatted = new Intl.NumberFormat("en-US").format(Math.round(amount));
  return `${toPersianDigits(formatted)} تومان`;
}

export function formatJalali(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  try {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(d);
  } catch {
    return toPersianDigits(d.toISOString().slice(0, 10));
  }
}

export function formatJalaliDateTime(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  try {
    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return toPersianDigits(d.toISOString().slice(0, 16).replace("T", " "));
  }
}

// Unambiguous alphabet without 0, O, 1, I, L
const VOUCHER_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateVoucherCode(): string {
  const bytes = crypto.randomBytes(8);
  let part1 = "";
  let part2 = "";
  for (let i = 0; i < 4; i++) {
    part1 += VOUCHER_ALPHABET[bytes[i] % VOUCHER_ALPHABET.length];
    part2 += VOUCHER_ALPHABET[bytes[i + 4] % VOUCHER_ALPHABET.length];
  }
  return `EYV-${part1}-${part2}`;
}

export function generateOrderNumber(): string {
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  const stamp = Date.now().toString().slice(-6);
  return `ORD-${stamp}-${suffix}`;
}

export function normalizeMobile(raw: string): string {
  // Convert Persian/Arabic digits to English first
  const english = raw
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/\s|-/g, "");
  if (english.startsWith("+98")) return "0" + english.slice(3);
  if (english.startsWith("98")) return "0" + english.slice(2);
  return english;
}

export function maskMobile(mobile: string): string {
  if (mobile.length < 7) return toPersianDigits(mobile);
  return toPersianDigits(`${mobile.slice(0, 4)}***${mobile.slice(-4)}`);
}
