import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { z } from "zod";
import { PublicShell } from "@/components/PublicShell";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(100, "That's too long"),
  email: z.string().trim().pipe(z.email("Enter a valid email address")),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number"),
  accept: z.boolean().refine((v) => v, "Accept the terms to continue"),
});
type RegisterInput = z.infer<typeof registerSchema>;

/**
 * Account-opening interest form. Demo only: nothing is sent or stored. The details stay in this
 * browser tab and are discarded when it closes.
 */
export function RegisterPage() {
  const [submitted, setSubmitted] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", mobile: "", accept: false },
  });

  return (
    <PublicShell skipTo="register-title" skipLabel="Skip to content">
      <main className="flex flex-1 items-start justify-center">
        <section
          aria-labelledby="register-title"
          className="glass flex w-full max-w-lg flex-col gap-5 rounded-2xl p-6 md:p-8"
        >
          <div>
            <h1 id="register-title" tabIndex={-1} className="text-2xl font-bold tracking-[-0.5px]">
              Open an account
            </h1>
            <p className="text-sm text-muted-foreground">
              Tell us how to reach you and a relationship manager will help you open a savings account and
              your first fixed deposit.
            </p>
          </div>

          {submitted ? (
            <Alert variant="success" title="Thanks, we've got your request">
              A relationship manager will contact you within [VALUE] working days. (Demo: nothing was sent or
              stored.)
            </Alert>
          ) : (
            <form
              noValidate
              onSubmit={handleSubmit(() => setSubmitted(true))}
              className="flex flex-col gap-4"
            >
              <Alert title="Demo form">
                This form doesn&apos;t send your details anywhere. Use sample data.
              </Alert>
              <Field id="reg-name" label="Full name" error={errors.name?.message} required>
                {(a11y) => <Input {...a11y} {...register("name")} autoComplete="name" className="h-11" />}
              </Field>
              <Field id="reg-email" label="Email" error={errors.email?.message} required>
                {(a11y) => (
                  <Input
                    {...a11y}
                    {...register("email")}
                    type="email"
                    autoComplete="email"
                    className="h-11"
                  />
                )}
              </Field>
              <Field
                id="reg-mobile"
                label="Mobile number"
                description="10 digits, without +91."
                error={errors.mobile?.message}
                required
              >
                {(a11y) => (
                  <Input
                    {...a11y}
                    {...register("mobile")}
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    className="h-11"
                  />
                )}
              </Field>
              <div className="flex flex-col gap-1">
                <div className="flex items-start gap-2.5">
                  <Checkbox
                    id="reg-accept"
                    {...register("accept")}
                    aria-invalid={errors.accept ? true : undefined}
                    aria-describedby={errors.accept ? "reg-accept-error" : undefined}
                  />
                  <Label htmlFor="reg-accept" className="leading-snug">
                    I agree to the{" "}
                    <Link to="/terms" className="text-acc-ink hover:underline">
                      Terms
                    </Link>{" "}
                    and{" "}
                    <Link to="/privacy" className="text-acc-ink hover:underline">
                      Privacy notice
                    </Link>
                    .
                  </Label>
                </div>
                {errors.accept && (
                  <p id="reg-accept-error" className="text-xs text-crit-ink">
                    {errors.accept.message}
                  </p>
                )}
              </div>
              <Button type="submit" size="lg" className="h-[46px] w-full">
                Request a call back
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
