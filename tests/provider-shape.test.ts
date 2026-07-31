import { describe, expect, it } from 'vitest';
import {
  adaptRequestShape,
  buildOpenAiBody,
  defaultRequestShape,
} from '@/lib/ai/provider';

/**
 * OpenAI request-shape compatibility.
 *
 * Model generations disagree about parameter names. GPT-5 and the o-series
 * renamed `max_tokens` to `max_completion_tokens` and accept only the default
 * temperature; GPT-4.x still uses the older shape. Getting this wrong returns a
 * 400 that the adapter swallows into a template fallback — the studio would
 * report a model as configured and silently never use it, which is exactly the
 * kind of failure nobody notices until the output is scrutinised.
 */
describe('default request shape by model generation', () => {
  it('uses the modern shape for the GPT-5 family', () => {
    for (const model of ['gpt-5', 'gpt-5.4-mini', 'gpt-5.5', 'gpt-5.2-pro', 'GPT-5.6-luna']) {
      const shape = defaultRequestShape(model);
      expect(shape.useCompletionTokens, model).toBe(true);
      expect(shape.includeTemperature, model).toBe(false);
    }
  });

  it('uses the modern shape for o-series reasoning models', () => {
    for (const model of ['o1', 'o3-mini', 'o4-mini']) {
      expect(defaultRequestShape(model).useCompletionTokens, model).toBe(true);
    }
  });

  it('uses the legacy shape for GPT-4.x', () => {
    for (const model of ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4-turbo']) {
      const shape = defaultRequestShape(model);
      expect(shape.useCompletionTokens, model).toBe(false);
      expect(shape.includeTemperature, model).toBe(true);
    }
  });
});

describe('request body construction', () => {
  it('sends max_completion_tokens and no temperature for GPT-5', () => {
    const body = buildOpenAiBody('gpt-5.4-mini', 'brief', defaultRequestShape('gpt-5.4-mini'));
    expect(body).toHaveProperty('max_completion_tokens');
    expect(body).not.toHaveProperty('max_tokens');
    expect(body).not.toHaveProperty('temperature');
  });

  it('sends max_tokens and an explicit temperature for GPT-4.x', () => {
    const body = buildOpenAiBody('gpt-4o-mini', 'brief', defaultRequestShape('gpt-4o-mini'));
    expect(body).toHaveProperty('max_tokens');
    expect(body).not.toHaveProperty('max_completion_tokens');
    expect(body).toMatchObject({ temperature: 0.3 });
  });

  it('gives reasoning models a larger budget, since reasoning consumes it', () => {
    const reasoning = buildOpenAiBody('gpt-5.5', 'brief', defaultRequestShape('gpt-5.5')) as {
      max_completion_tokens: number;
    };
    const legacy = buildOpenAiBody('gpt-4o-mini', 'brief', defaultRequestShape('gpt-4o-mini')) as {
      max_tokens: number;
    };
    expect(reasoning.max_completion_tokens).toBeGreaterThan(legacy.max_tokens);
  });

  it('always carries the drafting-assistant system prompt and the brief', () => {
    const body = buildOpenAiBody('gpt-5.5', 'THE BRIEF', defaultRequestShape('gpt-5.5')) as {
      messages: Array<{ role: string; content: string }>;
    };
    expect(body.messages[0]!.role).toBe('system');
    expect(body.messages[0]!.content).toMatch(/draft only|named human reviewer/i);
    expect(body.messages[1]).toMatchObject({ role: 'user', content: 'THE BRIEF' });
  });
});

describe('adapting to an unexpected model convention', () => {
  it('switches to max_completion_tokens when the API rejects max_tokens', () => {
    const next = adaptRequestShape(
      { useCompletionTokens: false, includeTemperature: true },
      'max_tokens',
      "Unsupported parameter: 'max_tokens' is not supported with this model. Use 'max_completion_tokens' instead.",
    );
    expect(next).toEqual({ useCompletionTokens: true, includeTemperature: true });
  });

  it('drops temperature when the API rejects the value', () => {
    const next = adaptRequestShape(
      { useCompletionTokens: true, includeTemperature: true },
      'temperature',
      "Unsupported value: 'temperature' does not support 0.3 with this model.",
    );
    expect(next).toEqual({ useCompletionTokens: true, includeTemperature: false });
  });

  it('gives up rather than looping when the adaptation was already applied', () => {
    expect(
      adaptRequestShape({ useCompletionTokens: true, includeTemperature: true }, 'max_tokens', ''),
    ).toBeNull();
    expect(
      adaptRequestShape({ useCompletionTokens: true, includeTemperature: false }, 'temperature', ''),
    ).toBeNull();
  });

  it('does not attempt to adapt an unrelated error', () => {
    expect(
      adaptRequestShape(
        { useCompletionTokens: false, includeTemperature: true },
        'model',
        'The model `gpt-9` does not exist',
      ),
    ).toBeNull();
  });

  it('recovers a legacy-shaped request for an unrecognised future model', () => {
    // A model name the pattern does not match starts on the legacy shape and
    // must still reach a working shape through adaptation alone.
    let shape = defaultRequestShape('some-future-model-7');
    expect(shape.useCompletionTokens).toBe(false);

    shape = adaptRequestShape(shape, 'max_tokens', 'use max_completion_tokens')!;
    expect(shape.useCompletionTokens).toBe(true);

    shape = adaptRequestShape(shape, 'temperature', 'only default supported')!;
    expect(shape).toEqual({ useCompletionTokens: true, includeTemperature: false });
  });
});
