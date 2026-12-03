import type { HTMLAttributes, ReactNode } from "react";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertVariant = "info" | "success" | "destructive";

const styles: Record<AlertVariant, { box: string; icon: ReactNode }> = {
  info: { box: "border-line2 bg-sunk", icon: <Info className="text-acc-ink" aria-hidden /> },
  success: { box: "border-line2 bg-sunk", icon: <CircleCheck className="text-ok-ink" aria-hidden /> },
  destructive: {
    box: "border-crit-line bg-crit-soft text-crit-ink",
    icon: <CircleAlert className="text-crit-ink" aria-hidden />,
  },
};

type AlertProps = Omit<HTMLAttributes<HTMLDivElement>, "title"> & {
  variant?: AlertVariant;
  title: ReactNode;
};

/** THEME_SPEC §6.2 Alert: radius 12, padding 12×14, icon + title 14/600 + body 13. Destructive = role="alert". */
export function Alert({ variant = "info", title, children, className, ...props }: AlertProps) {
  const s = styles[variant];
  return (
    <div
      role={variant === "destructive" ? "alert" : "status"}
      className={cn(
        "flex gap-2.5 rounded-lg border px-3.5 py-3 [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0",
        s.box,
        className,
      )}
      {...props}
    >
      {s.icon}
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        {children && <div className="text-[13px]">{children}</div>}
      </div>
    </div>
  );
}
