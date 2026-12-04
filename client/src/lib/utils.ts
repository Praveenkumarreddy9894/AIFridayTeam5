import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** Indian grouping (THEME_SPEC §8): 100000 → ₹1,00,000 */
export function formatINR(value: number): string {
  return inrFormatter.format(value);
}

/** Compact Indian units for chart axes and tight spaces: 250000 → ₹2.5L, 12500000 → ₹1.25Cr. */
export function formatINRCompact(value: number): string {
  const trim = (n: number) => String(Number(n.toFixed(2)));
  if (Math.abs(value) >= 1e7) return `₹${trim(value / 1e7)}Cr`;
  if (Math.abs(value) >= 1e5) return `₹${trim(value / 1e5)}L`;
  if (Math.abs(value) >= 1e3) return `₹${trim(value / 1e3)}K`;
  return `₹${Math.round(value)}`;
}
