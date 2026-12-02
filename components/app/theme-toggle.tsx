"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label="Toggle dark / light theme"
      onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}
    >
      {/* icon swap is CSS-driven via the .dark class, so no hydration mismatch */}
      <Sun className="hidden dark:block" />
      <Moon className="block dark:hidden" />
    </Button>
  );
}
