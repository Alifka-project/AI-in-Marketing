import 'server-only';

import type { ApprovedFact, GenAiRequest } from '@/types';
import { buildModelPrompt, generateTemplateDraft } from './templates';

/**
 * Optional server-side AI adapter.
 *
 * Three engines, chosen automatically:
 *
 *   1. OpenAI     when `OPENAI_API_KEY` is set
 *   2. Anthropic  when `ANTHROPIC_API_KEY` is set
 *   3. Template   always available, needs no key, fully deterministic
 *
 * The template engine is the default and the fallback. If a model call fails
 * for any reason the adapter falls back to it rather than surfacing an error,
 * so a live demonstration never breaks in front of an audience.
 *
 * The `server-only` import above is load-bearing: it makes the build fail if
 * this module is ever imported from a client component, which is what keeps
 * API keys out of the browser bundle.
 */

export type GenerationEngine = 'template' | `openai:${string}` | `anthropic:${string}`;

export interface GenerationOutcome {
  subject: string | null;
  body: string;
  callToAction: string;
  engine: GenerationEngine;
  /** Pre-approved brand copy blocks, empty when a live model wrote the draft. */
  standingStatements: string[];
  /** Set when a model was attempted but the template engine was used. */
  fallbackReason?: string;
}

type ProviderId = 'openai' | 'anthropic' | 'template';

const DEFAULT_MODELS: Record<Exclude<ProviderId, 'template'>, string> = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-sonnet-5',
};

const OPENAI_ENDPOINT = 'https://api.openai.com/v1/chat/completions';
const ANTHROPIC_ENDPOINT = 'https://api.anthropic.com/v1/messages';
const REQUEST_TIMEOUT_MS = 30_000;

export interface ProviderStatus {
  provider: ProviderId;
  configured: boolean;
  forcedTemplate: boolean;
  model: string;
  /** Safe to show in the browser: reports configuration, never the key. */
  description: string;
}

function resolveProvider(): ProviderId {
  if (process.env.OPENAI_API_KEY?.trim()) return 'openai';
  if (process.env.ANTHROPIC_API_KEY?.trim()) return 'anthropic';
  return 'template';
}

export function getProviderStatus(): ProviderStatus {
  const forcedTemplate = process.env.CASAVIDA_AI_MODE?.trim().toLowerCase() === 'template';
  const detected = resolveProvider();
  const provider: ProviderId = forcedTemplate ? 'template' : detected;

  const model =
    provider === 'template'
      ? 'template'
      : process.env.CASAVIDA_AI_MODEL?.trim() || DEFAULT_MODELS[provider];

  if (forcedTemplate) {
    return {
      provider: 'template',
      configured: detected !== 'template',
      forcedTemplate: true,
      model,
      description:
        'Deterministic template engine, forced by CASAVIDA_AI_MODE=template. Output is identical on every run.',
    };
  }

  if (provider === 'template') {
    return {
      provider,
      configured: false,
      forcedTemplate: false,
      model,
      description:
        'Deterministic template engine. No API key is configured, and none is required — every draft is grounded in the approved-fact library either way.',
    };
  }

  const label = provider === 'openai' ? 'OpenAI' : 'Anthropic';
  return {
    provider,
    configured: true,
    forcedTemplate: false,
    model,
    description: `${label} ${model}. The model drafts the copy; it is then run through exactly the same guardrails as template output, with no grounding exemption.`,
  };
}

export async function generateDraft(
  request: GenAiRequest,
  facts: ApprovedFact[],
  sustainabilityFacts: ApprovedFact[],
): Promise<GenerationOutcome> {
  const status = getProviderStatus();
  const template = generateTemplateDraft(request, facts, sustainabilityFacts);

  if (status.provider === 'template') {
    return { ...template, engine: 'template' };
  }

  const prompt = buildModelPrompt(request, facts, sustainabilityFacts);

  try {
    const modelCopy =
      status.provider === 'openai'
        ? await callOpenAi(prompt, status.model)
        : await callAnthropic(prompt, status.model);

    if (!modelCopy || !modelCopy.body.trim()) {
      return {
        ...template,
        engine: 'template',
        fallbackReason:
          'The model returned no usable text, so the deterministic template engine produced this draft instead.',
      };
    }

    return {
      subject: modelCopy.subject ?? template.subject,
      body: modelCopy.body,
      callToAction: request.callToAction.trim() || template.callToAction,
      engine: `${status.provider}:${status.model}` as GenerationEngine,
      // Model output gets no standing-copy exemption: every sentence it wrote
      // must trace to an approved fact on its own merits.
      standingStatements: [],
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'unknown error';
    return {
      ...template,
      engine: 'template',
      fallbackReason: `The ${status.provider === 'openai' ? 'OpenAI' : 'Anthropic'} call failed (${reason}), so the deterministic template engine produced this draft instead.`,
    };
  }
}

interface ModelCopy {
  subject: string | null;
  body: string;
}

/** Shared timeout wrapper so a hung provider cannot stall the request. */
async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timeout);
  }
}

/** Turn a provider error body into something a developer can act on. */
async function describeHttpError(response: Response): Promise<string> {
  let detail = '';
  try {
    const payload = (await response.json()) as { error?: { message?: string } };
    detail = payload.error?.message ?? '';
  } catch {
    // Non-JSON error body; the status alone will have to do.
  }
  if (response.status === 401) return 'HTTP 401 — the API key was rejected';
  if (response.status === 429) return 'HTTP 429 — rate limited or out of quota';
  return `HTTP ${response.status}${detail ? ` — ${detail}` : ''}`;
}

interface OpenAiResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

const OPENAI_SYSTEM_PROMPT =
  'You are a drafting assistant for a retailer’s marketing team. You draft only — a named human reviewer approves or rejects everything you produce, and nothing you write is published automatically. Follow the brief’s hard constraints exactly.';

/**
 * Request shape for a given model.
 *
 * OpenAI's parameter conventions differ by model generation. The GPT-5 family
 * and the o-series reasoning models renamed `max_tokens` to
 * `max_completion_tokens` and accept only the default temperature, while
 * GPT-4.x still uses the older shape. Sending the wrong one returns a 400,
 * which this adapter would otherwise swallow into a silent template fallback —
 * the model would appear configured and simply never be used.
 */
export interface OpenAiRequestShape {
  /** Use `max_completion_tokens` instead of `max_tokens`. */
  useCompletionTokens: boolean;
  /** Send an explicit temperature. */
  includeTemperature: boolean;
}

export function defaultRequestShape(model: string): OpenAiRequestShape {
  const isNewGeneration = /^(?:gpt-5|o[1-9])/i.test(model);
  return {
    useCompletionTokens: isNewGeneration,
    includeTemperature: !isNewGeneration,
  };
}

export function buildOpenAiBody(model: string, prompt: string, shape: OpenAiRequestShape) {
  // Reasoning models spend part of the budget on internal reasoning before
  // emitting any text, so a budget sized for a 4o-era completion can return an
  // empty message.
  const budget = shape.useCompletionTokens ? 4000 : 900;

  return {
    model,
    ...(shape.useCompletionTokens
      ? { max_completion_tokens: budget }
      : { max_tokens: budget }),
    // Low temperature where supported: this is grounded marketing copy
    // assembled from approved facts, not creative writing.
    ...(shape.includeTemperature ? { temperature: 0.3 } : {}),
    messages: [
      { role: 'system', content: OPENAI_SYSTEM_PROMPT },
      { role: 'user', content: prompt },
    ],
  };
}

/**
 * Adapt the request shape from the parameter OpenAI complained about.
 *
 * Returns null when the error is not a recoverable parameter mismatch. This
 * keeps the adapter working when a future model changes conventions again,
 * instead of silently degrading to templates.
 */
export function adaptRequestShape(
  shape: OpenAiRequestShape,
  errorParam: string | undefined,
  message: string,
): OpenAiRequestShape | null {
  if (errorParam === 'max_tokens' || /max_completion_tokens/.test(message)) {
    if (shape.useCompletionTokens) return null;
    return { ...shape, useCompletionTokens: true };
  }
  if (errorParam === 'temperature') {
    if (!shape.includeTemperature) return null;
    return { ...shape, includeTemperature: false };
  }
  return null;
}

async function callOpenAi(prompt: string, model: string): Promise<ModelCopy | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  return withTimeout(async (signal) => {
    let shape = defaultRequestShape(model);

    // At most two adaptations: one for the token parameter, one for temperature.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const response = await fetch(OPENAI_ENDPOINT, {
        method: 'POST',
        signal,
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(buildOpenAiBody(model, prompt, shape)),
      });

      if (response.ok) {
        const payload = (await response.json()) as OpenAiResponse;
        const text = payload.choices?.[0]?.message?.content?.trim();
        return text ? splitSubject(text) : null;
      }

      if (response.status === 400) {
        const { param, message } = await readErrorDetail(response);
        const next = adaptRequestShape(shape, param, message);
        if (next) {
          shape = next;
          continue;
        }
        throw new Error(`HTTP 400${message ? ` — ${message}` : ''}`);
      }

      throw new Error(await describeHttpError(response));
    }

    throw new Error('the request shape could not be adapted to this model');
  });
}

async function readErrorDetail(
  response: Response,
): Promise<{ param?: string; message: string }> {
  try {
    const payload = (await response.json()) as {
      error?: { message?: string; param?: string };
    };
    return { param: payload.error?.param, message: payload.error?.message ?? '' };
  } catch {
    return { message: '' };
  }
}

interface AnthropicResponse {
  content?: Array<{ type: string; text?: string }>;
}

async function callAnthropic(prompt: string, model: string): Promise<ModelCopy | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  return withTimeout(async (signal) => {
    const response = await fetch(ANTHROPIC_ENDPOINT, {
      method: 'POST',
      signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        temperature: 0.3,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) throw new Error(await describeHttpError(response));

    const payload = (await response.json()) as AnthropicResponse;
    const text = (payload.content ?? [])
      .filter((block) => block.type === 'text' && typeof block.text === 'string')
      .map((block) => block.text as string)
      .join('\n')
      .trim();

    return text ? splitSubject(text) : null;
  });
}

/** Pull a leading `SUBJECT: ...` line out of a model response. */
export function splitSubject(text: string): ModelCopy {
  const match = text.match(/^\s*SUBJECT:\s*(.+?)\s*\n+([\s\S]+)$/i);
  if (match) {
    return { subject: match[1]!.trim(), body: match[2]!.trim() };
  }
  return { subject: null, body: text.trim() };
}
