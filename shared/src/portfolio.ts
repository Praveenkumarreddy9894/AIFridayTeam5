import { z } from "zod";

/** What happens to an FD on its maturity date. */
export const maturityInstructionSchema = z.enum(["auto_renew", "pay_out", "not_given"]);
export type MaturityInstruction = z.infer<typeof maturityInstructionSchema>;

export const MATURITY_INSTRUCTION_LABELS: Record<MaturityInstruction, string> = {
  auto_renew: "Auto-renew",
  pay_out: "Pay out",
  not_given: "Not given",
};

const rupees = z.number().nonnegative();
const ratePct = z.number().min(0).max(100);
/** Account numbers never leave the server whole: only a masked form such as "FD ••••1024". */
const maskedNumber = z.string().regex(/^[A-Z]{2} ••••\d{4}$/);

export const fixedDepositSchema = z.object({
  id: z.string().min(1),
  maskedNumber,
  principal: rupees,
  ratePct,
  /** ISO date, yyyy-mm-dd. */
  maturityDate: z.iso.date(),
  instruction: maturityInstructionSchema,
  /** Interest credited in the current financial year, before TDS. */
  interestEarnedFy: rupees,
});
export type FixedDeposit = z.infer<typeof fixedDepositSchema>;

export const recurringDepositSchema = z
  .object({
    id: z.string().min(1),
    maskedNumber,
    monthlyInstalment: rupees,
    ratePct,
    instalmentsPaid: z.number().int().nonnegative(),
    instalmentsTotal: z.number().int().positive(),
  })
  .refine((rd) => rd.instalmentsPaid <= rd.instalmentsTotal, "Paid instalments exceed the total");
export type RecurringDeposit = z.infer<typeof recurringDepositSchema>;

export const mutualFundHoldingSchema = z.object({
  id: z.string().min(1),
  fundName: z.string().min(1),
  invested: rupees,
  currentValue: rupees,
  monthlySip: rupees,
});
export type MutualFundHolding = z.infer<typeof mutualFundHoldingSchema>;

/** GET /api/portfolio: the signed-in customer's own holdings. */
export const portfolioSchema = z.object({
  fixedDeposits: z.array(fixedDepositSchema),
  recurringDeposits: z.array(recurringDepositSchema),
  mutualFunds: z.array(mutualFundHoldingSchema),
});
export type Portfolio = z.infer<typeof portfolioSchema>;
