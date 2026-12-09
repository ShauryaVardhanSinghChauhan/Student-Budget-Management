import { z } from 'zod';
import { formatINR } from './money.ts';

export const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Invalid month format. Expected YYYY-MM.');

export const positiveIntPaiseSchema = z
  .number({ error: 'Amount must be a number in paise.' })
  .int('Amount must be an integer in paise.')
  .positive('Amount must be greater than ₹0.');

export const envelopeInputSchema = z.object({
  id: z.string().optional(),
  category: z
    .string()
    .trim()
    .min(1, 'Every envelope must have a category name.')
    .max(64, 'Category name must be 64 characters or fewer.'),
  limitPaise: positiveIntPaiseSchema,
});

export const saveBudgetSchema = z
  .object({
    month: monthSchema,
    allowancePaise: positiveIntPaiseSchema,
    envelopes: z.array(envelopeInputSchema),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    let totalAllocated = 0;

    for (let i = 0; i < data.envelopes.length; i++) {
      const env = data.envelopes[i];
      const lower = env.category.trim().toLowerCase();
      if (seen.has(lower)) {
        ctx.addIssue({
          code: 'custom',
          path: ['envelopes', i, 'category'],
          message: `Duplicate category found: "${env.category.trim()}".`,
        });
      }
      seen.add(lower);
      totalAllocated += env.limitPaise;
    }

    if (totalAllocated > data.allowancePaise) {
      const excess = totalAllocated - data.allowancePaise;
      ctx.addIssue({
        code: 'custom',
        path: ['envelopes'],
        message: `Your category allocation (${formatINR(totalAllocated)}) exceeds your monthly allowance (${formatINR(data.allowancePaise)}) by ${formatINR(excess)}.`,
      });
    }
  });

export const createExpenseSchema = z.object({
  envelopeId: z.string().trim().min(1, 'Please pick an envelope.'),
  amountPaise: positiveIntPaiseSchema,
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Please enter a valid date in YYYY-MM-DD format.')
    .refine((val) => {
      const [y, m, d] = val.split('-').map((n) => Number.parseInt(n, 10));
      const parsed = new Date(Date.UTC(y, m - 1, d));
      return (
        parsed.getUTCFullYear() === y &&
        parsed.getUTCMonth() === m - 1 &&
        parsed.getUTCDate() === d
      );
    }, 'Please enter a valid calendar date.'),
  note: z.string().trim().max(160, 'Note must be 160 characters or fewer.').optional().default(''),
});

export const suggestSplitSchema = z.object({
  allowancePaise: positiveIntPaiseSchema,
  month: monthSchema,
});
