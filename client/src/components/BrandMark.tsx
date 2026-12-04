import { cn } from "@/lib/utils";

/** Fictional demo bank. Not a real institution; used so the app never imitates a real bank's brand. */
export const BANK_NAME = "Lumen Bank";

/**
 * Mock bank logo: a classical bank façade (pediment, three columns, base) in a rounded
 * red tile, drawn with theme tokens so it follows light/dark mode.
 */
export function BankLogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden className={cn("size-8 shrink-0", className)}>
      <rect width="40" height="40" rx="10" className="fill-primary" />
      <g className="fill-primary-foreground">
        <path d="M20 7.5 32 14H8z" />
        <rect x="9" y="15.5" width="22" height="2" rx="1" />
        <rect x="11" y="19" width="3.2" height="10" rx="1" />
        <rect x="18.4" y="19" width="3.2" height="10" rx="1" />
        <rect x="25.8" y="19" width="3.2" height="10" rx="1" />
        <rect x="8" y="30.5" width="24" height="2.5" rx="1.25" />
      </g>
      <circle cx="20" cy="11.6" r="1.4" className="fill-primary" />
    </svg>
  );
}

/** Logo mark + wordmark, used in every page header. */
export function BrandMark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className="flex items-center gap-2.5">
      <BankLogoMark className={size === "lg" ? "size-11" : "size-8"} />
      <span className="flex flex-col leading-none">
        <span className={cn("font-bold tracking-[-0.4px]", size === "lg" ? "text-[22px]" : "text-[17px]")}>
          Lumen<span className="text-acc-ink"> Bank</span>
        </span>
        <span className="mono-label mt-1 !text-[10px]">Demo · not a real bank</span>
      </span>
    </span>
  );
}
