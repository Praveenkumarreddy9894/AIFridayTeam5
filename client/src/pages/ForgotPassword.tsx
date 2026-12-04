import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { PublicShell } from "@/components/PublicShell";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const forgotSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your ID or email").max(254, "That's too long"),
});
type ForgotInput = z.infer<typeof forgotSchema>;

/** Password-reset request. Demo only: no email is sent and the response never reveals whether an account exists. */
export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const isBanker = searchParams.get("as") === "banker";
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotInput>({ resolver: zodResolver(forgotSchema), defaultValues: { identifier: "" } });

  return (
    <PublicShell skipTo="forgot-title" skipLabel="Skip to content">
      <main className="flex flex-1 items-start justify-center">
        <section
          aria-labelledby="forgot-title"
          className="glass flex w-full max-w-md flex-col gap-5 rounded-2xl p-6 md:p-8"
        >
          <div>
            <h1 id="forgot-title" tabIndex={-1} className="text-2xl font-bold tracking-[-0.5px]">
              Reset your password
            </h1>
            <p className="text-sm text-muted-foreground">
              {isBanker
                ? "Bank staff passwords are reset by IT. Enter your Employee ID and we'll raise a request."
                : "Enter your Customer ID or email and we'll send you a reset link."}
            </p>
          </div>

          {sent ? (
            <Alert variant="success" title="Check your inbox">
              If an account matches those details, you&apos;ll receive instructions shortly. (Demo: no email
              is actually sent.)
            </Alert>
          ) : (
            <form noValidate onSubmit={handleSubmit(() => setSent(true))} className="flex flex-col gap-4">
              <Field
                id="forgot-identifier"
                label={isBanker ? "Employee ID or email" : "Customer ID or email"}
                error={errors.identifier?.message}
                required
              >
                {(a11y) => (
                  <Input {...a11y} {...register("identifier")} autoComplete="username" className="h-11" />
                )}
              </Field>
              <Button type="submit" size="lg" className="h-[46px] w-full">
                Send reset instructions
              </Button>
            </form>
          )}

          <Link
            to="/login"
            className="flex items-center gap-1.5 text-sm font-medium text-acc-ink hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back to sign in
          </Link>
        </section>
      </main>
    </PublicShell>
  );
}
