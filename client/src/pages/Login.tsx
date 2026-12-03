import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Lock, Sparkles } from "lucide-react";
import { loginSchema, type LoginInput } from "@app/shared";
import { login } from "@/auth/authApi";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { Spinner } from "@/components/ui/spinner";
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
        body: "Those details don't match our records. Check them and try again.",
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

const STATS = [
  { label: "Decisions explained", value: "[VALUE]" },
  { label: "Avg. approval time", value: "[VALUE]", hero: true },
  { label: "Human-reviewed", value: "[VALUE]" },
];

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [formError, setFormError] = useState<FormError | null>(null);

  const {
    register,
    handleSubmit,
    resetField,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "", remember: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await login(values);
      navigate(safeRedirect(searchParams.get("redirect")), { replace: true });
    } catch (err) {
      resetField("password");
      setFormError(toFormError(err));
      setFocus("password");
    }
  });

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 p-5 md:p-9">
      <a
        href="#login-form"
        className="sr-only rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to sign-in form
      </a>

      <header className="flex items-center justify-between">
        <BrandMark />
        <ThemeToggle />
      </header>

      <main className="flex flex-1 flex-wrap items-stretch gap-3.5">
        {/* Brand tile (7) */}
        <section
          aria-labelledby="login-headline"
          className="glass flex min-w-[min(100%,300px)] flex-[7] flex-col gap-5 rounded-2xl p-6 md:p-9"
        >
          <Badge variant="ai" className="w-fit">
            <Sparkles aria-hidden /> AI-powered banking
          </Badge>
          <h1
            id="login-headline"
            className="text-[40px] font-bold leading-[1.08] tracking-[-1.5px] md:text-[52px]"
          >
            Banking that <span className="text-acc-ink">explains</span> itself.
          </h1>
          <p className="max-w-md text-[15px] text-muted-foreground">
            Every AI decision comes with its reasons, its sources, and a human who approves it.
          </p>

          <ul className="hidden grid-cols-3 gap-3 md:grid" aria-label="Sample figures">
            {STATS.map((s) => (
              <li
                key={s.label}
                className={cn(
                  "flex flex-col gap-1 rounded-xl p-3.5",
                  s.hero ? "bg-primary text-primary-foreground" : "border border-line2 bg-sunk",
                )}
              >
                <span className="font-mono text-2xl font-bold">{s.value}</span>
                <span className={cn("text-xs", s.hero ? "text-primary-foreground" : "text-muted-foreground")}>
                  {s.label}
                </span>
              </li>
            ))}
          </ul>

          <figure className="mt-auto hidden rounded-xl border border-line2 bg-sunk p-4 md:block">
            <figcaption className="mono-label mb-2">✦ Copilot · sample</figcaption>
            <blockquote className="text-sm text-ink2">
              “This payment was flagged because the merchant is new and the amount is above your usual pattern
              [1]. Approve or escalate?”
            </blockquote>
          </figure>
        </section>

        {/* Form tile (5) */}
        <section
          aria-labelledby="login-title"
          className="glass flex min-w-[min(100%,300px)] flex-[5] flex-col gap-5 rounded-2xl p-6 md:p-8"
        >
          <div>
            <h2 id="login-title" className="text-2xl font-bold tracking-[-0.5px]">
              Welcome back
            </h2>
            <p className="text-sm text-muted-foreground">Sign in to continue.</p>
          </div>

          <form
            id="login-form"
            noValidate
            onSubmit={onSubmit}
            aria-busy={isSubmitting}
            className="flex flex-col gap-4"
          >
            {formError && (
              <Alert variant="destructive" title={formError.title}>
                {formError.body}
              </Alert>
            )}

            <Field
              id="identifier"
              label="Username"
              description="Your email or Customer ID."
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
              id="password"
              label="Password"
              error={errors.password?.message}
              required
              labelAction={
                <Link to="/forgot-password" className="text-xs font-medium text-acc-ink hover:underline">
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
              <Checkbox id="remember" {...register("remember")} />
              <Label htmlFor="remember">Keep me signed in</Label>
            </div>

            <Button type="submit" size="lg" className="h-[46px] w-full" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Spinner className="border-white/40 border-t-white" label="Signing in" /> Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight aria-hidden />
                </>
              )}
            </Button>
          </form>

          <p className="flex items-center justify-center gap-1.5 text-xs text-ok-ink">
            <Lock className="size-3.5" aria-hidden /> Encrypted connection
          </p>
          <p className="text-center text-sm text-muted-foreground">
            New here?{" "}
            <Link to="/register" className="font-medium text-acc-ink hover:underline">
              Open an account
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
