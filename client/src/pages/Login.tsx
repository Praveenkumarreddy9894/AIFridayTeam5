import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Landmark,
  Lock,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { loginSchema, type LoginInput, type Role } from "@app/shared";
import { useLogin } from "@/auth/useAuth";
import { BrandMark } from "@/components/BrandMark";
import { PublicShell } from "@/components/PublicShell";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError, NETWORK_ERROR_STATUS } from "@/lib/apiClient";
import { safeRedirect } from "@/lib/safeRedirect";
import { cn } from "@/lib/utils";

type FormError = { title: string; body: string };

function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

/** One generic message per failure class: never reveals whether the username exists. */
function toFormError(err: unknown): FormError {
  if (err instanceof ApiError) {
    if (err.status === 400 || err.status === 401) {
      return {
        title: "Couldn't sign you in",
        body: "Those details don't match our records. Check them, and that you're on the right tab, then try again.",
      };
    }
    if (err.status === 423 || err.status === 429) {
      const wait = err.retryAfterSeconds
        ? `Try again in ${formatWait(err.retryAfterSeconds)}.`
        : "Try again later.";
      return {
        title: "Sign-in temporarily paused",
        body: `Too many attempts, so we've paused sign-in to protect your account. ${wait}`,
      };
    }
    if (err.status === NETWORK_ERROR_STATUS) {
      return { title: "Can't reach the server", body: "Check your connection and try again." };
    }
  }
  return { title: "Something went wrong", body: "Please try again in a moment." };
}

const FEATURES = [
  {
    icon: Landmark,
    title: "Every fixed deposit in one place",
    body: "Track maturity dates, renewal instructions and interest at a glance.",
  },
  {
    icon: Sparkles,
    title: "FD Copilot with sources",
    body: "Ask about rates, renewals or premature withdrawal and see exactly where each answer comes from.",
  },
  {
    icon: ShieldCheck,
    title: "A human approves every action",
    body: "The AI only suggests. Nothing happens to an account without a person's approval.",
  },
];

const STATS = [
  { label: "FD rates up to (p.a.)", value: "[VALUE]%" },
  { label: "Deposits served", value: "[VALUE]", hero: true },
  { label: "Branches", value: "[VALUE]" },
];

const PORTALS: Record<
  Role,
  { tab: string; icon: typeof UserRound; identifierLabel: string; identifierHint: string; intro: string }
> = {
  customer: {
    tab: "Customer",
    icon: UserRound,
    identifierLabel: "Customer ID or email",
    identifierHint: "As printed on your welcome letter.",
    intro: "Manage your fixed deposits and ask the FD Copilot.",
  },
  banker: {
    tab: "Banker",
    icon: Building2,
    identifierLabel: "Employee ID or email",
    identifierHint: "Your bank staff credentials.",
    intro: "Service FD maturities and review Copilot suggestions.",
  },
};

export function LoginPage() {
  const [portal, setPortal] = useState<Role>("customer");

  return (
    <PublicShell skipTo="login-tabs" skipLabel="Skip to sign-in form" brand="mobile">
      <main className="flex flex-1 flex-wrap items-stretch gap-3.5">
        <BrandPanel />

        {/* Form tile (5) */}
        <section
          aria-labelledby="login-title"
          className="glass order-first flex min-w-[min(100%,300px)] flex-[5] flex-col gap-5 rounded-2xl p-6 md:order-none md:p-8"
        >
          <div>
            <h2 id="login-title" className="text-2xl font-bold tracking-[-0.5px]">
              Welcome back
            </h2>
            <p className="text-sm text-muted-foreground">Choose how you bank with us, then sign in.</p>
          </div>

          <Tabs value={portal} onValueChange={(v) => setPortal(v === "banker" ? "banker" : "customer")}>
            <TabsList id="login-tabs" aria-label="Sign in as" className="grid w-full grid-cols-2">
              {(Object.keys(PORTALS) as Role[]).map((role) => {
                const Icon = PORTALS[role].icon;
                return (
                  <TabsTrigger key={role} value={role} className="flex items-center justify-center gap-1.5">
                    <Icon className="size-4" aria-hidden /> {PORTALS[role].tab}
                  </TabsTrigger>
                );
              })}
            </TabsList>
            {(Object.keys(PORTALS) as Role[]).map((role) => (
              <TabsContent key={role} value={role}>
                <LoginForm portal={role} />
              </TabsContent>
            ))}
          </Tabs>

          <p className="flex items-center justify-center gap-1.5 text-xs text-ok-ink">
            <Lock className="size-3.5" aria-hidden /> Encrypted connection
          </p>
          {portal === "customer" ? (
            <p className="text-center text-sm text-muted-foreground">
              New to Lumen Bank?{" "}
              <Link to="/register" className="font-medium text-acc-ink hover:underline">
                Open an account
              </Link>
            </p>
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              Staff access problems?{" "}
              <Link to="/help#staff-access" className="font-medium text-acc-ink hover:underline">
                Contact IT support
              </Link>
            </p>
          )}
        </section>
      </main>
    </PublicShell>
  );
}

/** Left (7): logo, headline, three feature points, sample stats. */
function BrandPanel() {
  return (
    <section
      aria-labelledby="login-headline"
      className="glass flex min-w-[min(100%,300px)] flex-[7] flex-col gap-6 rounded-2xl p-6 md:p-9"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="hidden md:block">
          <BrandMark size="lg" />
        </span>
        <Badge variant="ai">
          <Sparkles aria-hidden /> AI-powered banking
        </Badge>
      </div>

      <div className="flex flex-col gap-3">
        <h1
          id="login-headline"
          className="text-[36px] font-bold leading-[1.08] tracking-[-1.5px] md:text-[48px]"
        >
          Banking that <span className="text-acc-ink">explains</span> itself.
        </h1>
        <p className="max-w-md text-[15px] text-muted-foreground">
          Fixed deposits made simple for customers, and faster servicing for bank staff, with an AI Copilot
          that shows its sources.
        </p>
      </div>

      <ul className="flex flex-col gap-4" aria-label="Why Lumen Bank">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-acc-soft text-acc-ink"
            >
              <Icon className="size-[18px]" />
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{title}</span>
              <span className="text-[13px] text-muted-foreground">{body}</span>
            </span>
          </li>
        ))}
      </ul>

      <ul className="mt-auto hidden grid-cols-3 gap-3 md:grid" aria-label="Sample figures">
        {STATS.map((s) => (
          <li
            key={s.label}
            className={cn(
              "flex flex-col gap-1 rounded-xl p-3.5",
              s.hero ? "bg-primary text-primary-foreground" : "border border-line2 bg-sunk",
            )}
          >
            <span className={cn("text-xs", s.hero ? "text-primary-foreground" : "text-muted-foreground")}>
              {s.label}
            </span>
            <span className="font-mono text-xl font-bold">{s.value}</span>
          </li>
        ))}
      </ul>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <BadgeCheck className="size-3.5 shrink-0" aria-hidden />
        Lumen Bank is fictional. All figures are placeholders for demonstration.
      </p>
    </section>
  );
}

function LoginForm({ portal }: { portal: Role }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [formError, setFormError] = useState<FormError | null>(null);
  const login = useLogin();
  const copy = PORTALS[portal];
  const id = (name: string) => `${portal}-${name}`;

  const {
    register,
    handleSubmit,
    resetField,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { portal, identifier: "", password: "", remember: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login.mutateAsync(values);
      navigate(safeRedirect(searchParams.get("redirect")), { replace: true });
    } catch (err) {
      resetField("password");
      setFormError(toFormError(err));
      setFocus("password");
    }
  });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-busy={isSubmitting}
      aria-label={`${copy.tab} sign in`}
      className="flex flex-col gap-4"
    >
      <p className="text-[13px] text-muted-foreground">{copy.intro}</p>

      {formError && (
        <Alert variant="destructive" title={formError.title}>
          {formError.body}
        </Alert>
      )}

      <input type="hidden" {...register("portal")} />

      <Field
        id={id("identifier")}
        label={copy.identifierLabel}
        description={copy.identifierHint}
        error={errors.identifier?.message}
        required
      >
        {(a11y) => (
          <Input
            {...a11y}
            {...register("identifier")}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-11"
          />
        )}
      </Field>

      <Field
        id={id("password")}
        label="Password"
        error={errors.password?.message}
        required
        labelAction={
          <Link
            to={`/forgot-password?as=${portal}`}
            className="text-xs font-medium text-acc-ink hover:underline"
          >
            Forgot password?
          </Link>
        }
      >
        {(a11y) => (
          <PasswordInput
            {...a11y}
            {...register("password")}
            autoComplete="current-password"
            className="h-11"
          />
        )}
      </Field>

      <div className="flex items-center gap-2.5">
        <Checkbox id={id("remember")} {...register("remember")} />
        <Label htmlFor={id("remember")}>Keep me signed in</Label>
      </div>

      <Button type="submit" size="lg" className="h-[46px] w-full" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Spinner className="border-white/40 border-t-white" label="Signing in" /> Signing in…
          </>
        ) : (
          <>
            Sign in as {copy.tab.toLowerCase()} <ArrowRight aria-hidden />
          </>
        )}
      </Button>
    </form>
  );
}
