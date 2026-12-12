import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { SuggestedEnvelope, SuggestedSplitData } from '../src/types/budget.ts';
import { saveBudgetSchema } from '../src/lib/validation.ts';

export interface SplitSuggestionOutput extends SuggestedSplitData {
  source: 'api' | 'mock';
}

export interface SplitSuggestionProvider {
  readonly source: 'api' | 'mock';
  suggest(allowancePaise: number, month: string): Promise<SuggestedEnvelope[]>;
}

/**
 * Deterministic Mock Provider (used automatically when no GEMINI_API_KEY is configured).
 * Rules: Food 30%, Travel 15%, Shopping 10%, Education 20%, Entertainment 10%, Emergency Savings 10% (5% unallocated).
 */
export class MockSplitProvider implements SplitSuggestionProvider {
  readonly source = 'mock' as const;

  async suggest(allowancePaise: number, _month: string): Promise<SuggestedEnvelope[]> {
    const rules: Array<{ category: string; pct: number; rationale: string }> = [
      { category: 'Food', pct: 30, rationale: 'Hostel mess, tiffin & groceries (30%)' },
      { category: 'Travel', pct: 15, rationale: 'Metro pass, campus shuttle & autos (15%)' },
      { category: 'Shopping', pct: 10, rationale: 'Toiletries, clothes & room supplies (10%)' },
      { category: 'Education', pct: 20, rationale: 'Textbooks, lab manuals & printouts (20%)' },
      { category: 'Entertainment', pct: 10, rationale: 'Weekend outings & subscriptions (10%)' },
      { category: 'Emergency Savings', pct: 10, rationale: 'Safety net for unexpected hostel costs (10%)' },
    ];

    return rules.map((r) => ({
      category: r.category,
      limitPaise: Math.max(100, Math.trunc((allowancePaise * r.pct) / 100)),
      rationale: r.rationale,
    }));
  }
}

/**
 * Real Gemini API Provider using @google/genai with strict JSON schema, timeout, and retry.
 */
export class GeminiSplitProvider implements SplitSuggestionProvider {
  readonly source = 'api' as const;
  private ai: GoogleGenAI;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  private async callOnce(allowancePaise: number, month: string): Promise<SuggestedEnvelope[]> {
    const allowanceRupees = Math.trunc(allowancePaise / 100);
    const timeoutMs = 7000;

    const apiPromise = this.ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Suggest a beginner-friendly monthly student budget split for month ${month} with a total allowance of ₹${allowanceRupees} (${allowancePaise} paise).
Return 5 to 6 student spending envelopes (such as Food, Travel, Education, Shopping, Entertainment, Emergency Savings).
Keep the sum of all limitPaise strictly less than or equal to ${allowancePaise} (ideally leaving 5-15% unallocated for hostel essentials). Every limitPaise must be a positive integer.`,
      config: {
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
        systemInstruction:
          'You are a student budgeting assistant. Output strictly valid JSON matching the schema, using integer paise.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            envelopes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  limitPaise: { type: Type.INTEGER },
                  rationale: { type: Type.STRING },
                },
                required: ['category', 'limitPaise', 'rationale'],
              },
            },
          },
          required: ['envelopes'],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Gemini API request timed out')), timeoutMs);
    });

    const response = await Promise.race([apiPromise, timeoutPromise]);
    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText) as { envelopes?: SuggestedEnvelope[] };
    if (!Array.isArray(parsed.envelopes) || parsed.envelopes.length === 0) {
      throw new Error('Empty suggestion returned from AI provider');
    }
    return parsed.envelopes;
  }

  async suggest(allowancePaise: number, month: string): Promise<SuggestedEnvelope[]> {
    try {
      return await this.callOnce(allowancePaise, month);
    } catch {
      // Single retry on transient error/timeout
      return await this.callOnce(allowancePaise, month);
    }
  }
}

/**
 * Server-side post-processor: converts raw AI/mock suggestions to integer paise,
 * deduplicates categories, guarantees sum <= allowancePaise, and re-runs Zod allowance validation.
 */
export function postProcessSuggestedEnvelopes(
  raw: SuggestedEnvelope[],
  allowancePaise: number,
  month: string,
): SuggestedEnvelope[] {
  const seen = new Set<string>();
  const cleaned: SuggestedEnvelope[] = [];

  for (const item of raw) {
    const category = String(item.category ?? '').trim().slice(0, 64);
    if (!category) continue;
    const lower = category.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);

    const limitInt = Math.trunc(Number(item.limitPaise));
    if (!Number.isFinite(limitInt) || limitInt <= 0) continue;

    cleaned.push({
      category,
      limitPaise: limitInt,
      rationale: String(item.rationale ?? 'Suggested allocation').trim().slice(0, 120),
    });
  }

  if (cleaned.length === 0) {
    return [
      {
        category: 'Food',
        limitPaise: Math.max(100, Math.trunc((allowancePaise * 50) / 100)),
        rationale: 'Hostel meals & essentials',
      },
    ];
  }

  // Enforce sum <= allowancePaise strictly in integer paise
  let sum = cleaned.reduce((acc, e) => acc + e.limitPaise, 0);
  if (sum > allowancePaise) {
    for (const env of cleaned) {
      env.limitPaise = Math.max(100, Math.trunc((env.limitPaise * allowancePaise) / sum));
    }
    sum = cleaned.reduce((acc, e) => acc + e.limitPaise, 0);
    let idx = cleaned.length - 1;
    while (sum > allowancePaise && idx >= 0) {
      const excess = sum - allowancePaise;
      const cut = Math.min(excess, Math.max(0, cleaned[idx].limitPaise - 1));
      cleaned[idx].limitPaise -= cut;
      sum -= cut;
      idx--;
    }
  }

  // Final Zod validation check against shared saveBudgetSchema
  const validated = saveBudgetSchema.safeParse({
    month,
    allowancePaise,
    envelopes: cleaned.map((e) => ({ category: e.category, limitPaise: e.limitPaise })),
  });
  if (!validated.success) {
    throw new Error(validated.error.issues[0]?.message ?? 'Suggestion failed validation.');
  }

  return cleaned;
}

export async function generateBudgetSplitSuggestion(params: {
  allowancePaise: number;
  month: string;
}): Promise<SplitSuggestionOutput> {
  const apiKey = process.env.GEMINI_API_KEY;
  const hasRealKey =
    Boolean(apiKey) &&
    apiKey !== 'MY_GEMINI_API_KEY' &&
    !apiKey!.startsWith('YOUR_');

  const mockProvider = new MockSplitProvider();
  let provider: SplitSuggestionProvider = hasRealKey
    ? new GeminiSplitProvider(apiKey!)
    : mockProvider;

  let rawEnvelopes: SuggestedEnvelope[];
  let usedSource: 'api' | 'mock' = provider.source;

  try {
    rawEnvelopes = await provider.suggest(params.allowancePaise, params.month);
  } catch {
    // Graceful fallback to deterministic mock if external LLM fails/times out
    provider = mockProvider;
    usedSource = 'mock';
    rawEnvelopes = await mockProvider.suggest(params.allowancePaise, params.month);
  }

  const envelopes = postProcessSuggestedEnvelopes(
    rawEnvelopes,
    params.allowancePaise,
    params.month,
  );
  const totalSuggestedPaise = envelopes.reduce((sum, e) => sum + e.limitPaise, 0);

  return {
    source: usedSource,
    isMock: usedSource === 'mock',
    label: 'AI-assisted suggestion',
    allowancePaise: params.allowancePaise,
    totalSuggestedPaise,
    essentialsBufferPaise: Math.max(0, params.allowancePaise - totalSuggestedPaise),
    envelopes,
  };
}
