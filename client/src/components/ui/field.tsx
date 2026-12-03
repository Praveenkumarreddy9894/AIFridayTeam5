import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type FieldControlProps = {
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
  "aria-required": true | undefined;
};

type FieldProps = {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  error?: string;
  required?: boolean;
  /** Extra content on the label row (e.g. a "Forgot?" link). */
  labelAction?: ReactNode;
  className?: string;
  /** Receives the a11y wiring so every control gets aria-invalid / aria-describedby right (§4, §9). */
  children: (control: FieldControlProps) => ReactNode;
};

/** THEME_SPEC §6.1 Field: Label → control → description (12px muted) → error (12px --crit-ink). */
export function Field({
  id,
  label,
  description,
  error,
  required,
  labelAction,
  className,
  children,
}: FieldProps) {
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} required={required}>
          {label}
        </Label>
        {labelAction}
      </div>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
        "aria-required": required ? true : undefined,
      })}
      {description && (
        <p id={descriptionId} className="text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs text-crit-ink">
          {error}
        </p>
      )}
    </div>
  );
}
