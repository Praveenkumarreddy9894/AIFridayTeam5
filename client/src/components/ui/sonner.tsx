import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/lib/theme";

/** THEME_SPEC §6.3 Toast: glass card radius 12, bottom-right. Sonner provides the live region. */
export function Toaster() {
  const { theme } = useTheme();
  return (
    <Sonner
      theme={theme}
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: "glass-pop !rounded-lg !text-foreground !font-sans",
          title: "!text-[13px] !font-semibold",
          description: "!text-xs !text-muted-foreground",
          success: "[&_[data-icon]]:!text-ok-ink",
          error: "[&_[data-icon]]:!text-crit-ink",
        },
      }}
    />
  );
}
