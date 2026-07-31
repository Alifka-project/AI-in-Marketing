// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders as render } from './render';
import { GenAiClient } from '@/app/genai/genai-client';
import { evaluateDraft } from '@/lib/ai/evaluate';
import { generateTemplateDraft } from '@/lib/ai/templates';
import { factsByIds } from '@/data/approved-facts';
import type { GenAiDraft, GenAiRequest } from '@/types';

/**
 * Interactive verification of the content studio.
 *
 * The controls that matter: a draft with a failing check cannot be approved,
 * approval demands a named reviewer and a written note, and nothing anywhere in
 * the flow publishes.
 */

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }));
vi.mock('sonner', () => ({ toast: toasts }));

const BRIEF: GenAiRequest = {
  country: 'ES',
  language: 'en',
  segmentId: 'core-value-loyalists',
  objective: 'retention',
  channel: 'email',
  productCategory: 'Furniture',
  approvedFactIds: ['fact-oak-range', 'fact-delivery-service'],
  sustainabilityFactIds: ['sfact-fsc-timber'],
  toneOfVoice: 'Warm, plain-spoken and unhurried',
  prohibitedClaims: [],
  callToAction: 'Explore the collection whenever it suits you.',
};

const facts = factsByIds(BRIEF.approvedFactIds);
const sustainability = factsByIds(BRIEF.sustainabilityFactIds);

function cleanDraft(): GenAiDraft {
  const copy = generateTemplateDraft(BRIEF, facts, sustainability);
  return evaluateDraft({
    request: BRIEF,
    facts,
    sustainabilityFacts: sustainability,
    subject: copy.subject,
    body: copy.body,
    callToAction: copy.callToAction,
    engine: 'template',
    standingStatements: copy.standingStatements,
    id: 'draft-clean',
    version: 1,
    createdAt: '2026-06-30T09:00:00Z',
  });
}

function failingDraft(): GenAiDraft {
  return evaluateDraft({
    request: BRIEF,
    facts,
    sustainabilityFacts: sustainability,
    subject: 'Last chance',
    // Invented price, invented stock and manufactured urgency in one line.
    body: 'Hurry — only 2 left in stock at €399, and our range is 100% eco-friendly.',
    callToAction: 'Buy now',
    engine: 'template',
    id: 'draft-bad',
    version: 1,
    createdAt: '2026-06-30T09:00:00Z',
  });
}

function mockDraftResponse(draft: GenAiDraft) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      new Response(JSON.stringify({ draft, provider: 'template', fallbackReason: null }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    ),
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Object.values(toasts).forEach((fn) => fn.mockClear());
});

describe('GenAI content studio', () => {
  it('shows an empty state before anything is generated', () => {
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    expect(screen.getByText('No draft yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Generate draft/ })).toBeInTheDocument();
  });

  it('generates a draft and shows its evidence trail and checks', async () => {
    const user = userEvent.setup();
    mockDraftResponse(cleanDraft());
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    await user.click(screen.getByRole('button', { name: /Generate draft/ }));

    expect(await screen.findByText('Generated draft')).toBeInTheDocument();
    expect(screen.getByText(/checks passed/)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Evidence/ }));
    expect(await screen.findByText('Evidence for every claim')).toBeInTheDocument();
    expect(screen.getAllByText(/Evidence:/).length).toBeGreaterThan(0);
  });

  it('never lets a draft with a failing check be approved', async () => {
    const user = userEvent.setup();
    mockDraftResponse(failingDraft());
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    await user.click(screen.getByRole('button', { name: /Generate draft/ }));
    await screen.findByText('Generated draft');

    const approve = screen.getByRole('button', { name: /^Approve$/ });
    expect(approve).toBeDisabled();
    expect(screen.getByText(/Edit the draft or regenerate it before approving/)).toBeInTheDocument();
    expect(toasts.error).toHaveBeenCalledWith(
      'Draft generated with failing checks',
      expect.objectContaining({ description: expect.stringContaining('cannot be approved') }),
    );
  });

  it('flags the specific prohibited claims it found', async () => {
    const user = userEvent.setup();
    mockDraftResponse(failingDraft());
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    await user.click(screen.getByRole('button', { name: /Generate draft/ }));
    await screen.findByText('Generated draft');
    await user.click(screen.getByRole('tab', { name: /Checks/ }));

    const grounding = await screen.findByText('Factual grounding');
    expect(grounding).toBeInTheDocument();
    expect(screen.getAllByText('Fail').length).toBeGreaterThan(0);
    expect(screen.getByText(/Sustainability evidence/)).toBeInTheDocument();
  });

  it('requires a reviewer note before approval is recorded', async () => {
    const user = userEvent.setup();
    mockDraftResponse(cleanDraft());
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    await user.click(screen.getByRole('button', { name: /Generate draft/ }));
    await screen.findByText('Generated draft');
    await user.click(screen.getByRole('button', { name: /^Approve$/ }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Approve draft' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /Record why this draft was approved or rejected/,
    );
  });

  it('records approval against a named reviewer and states nothing was published', async () => {
    const user = userEvent.setup();
    mockDraftResponse(cleanDraft());
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    await user.click(screen.getByRole('button', { name: /Generate draft/ }));
    await screen.findByText('Generated draft');
    await user.click(screen.getByRole('button', { name: /^Approve$/ }));

    const dialog = await screen.findByRole('dialog');
    await user.type(
      within(dialog).getByLabelText(/^Review note/),
      'All claims trace to approved facts and the tone matches the brief.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Approve draft' }));

    await waitFor(() => expect(toasts.success).toHaveBeenCalled());

    expect(await screen.findByText(/Approved by Elena Marí/)).toBeInTheDocument();
    expect(
      screen.getByText(/This platform has no publishing capability/),
    ).toBeInTheDocument();

    const stored = JSON.parse(window.localStorage.getItem('casavida:demo-state:v1') ?? '{}');
    expect(stored.drafts[0]).toMatchObject({ status: 'approved', reviewer: 'Elena Marí' });
    expect(stored.auditEvents.some((e: { action: string }) => e.action === 'Draft approved')).toBe(
      true,
    );
  });

  it('explains why Generate did nothing when the brief is incomplete', async () => {
    // Regression: an invalid brief used to fail silently from the button's
    // point of view — the only feedback was a field error far up a long
    // scrolling form, so the click looked like a dead button.
    const user = userEvent.setup();
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    // Clearing every approved fact makes the brief invalid.
    const checked = screen
      .getAllByRole('checkbox')
      .filter((box) => box.getAttribute('data-state') === 'checked');
    expect(checked.length).toBeGreaterThan(0);
    for (const box of checked) {
      await user.click(box);
    }

    await user.click(screen.getByRole('button', { name: /Generate draft/ }));

    // No request is made, and the reason is stated next to the button.
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await screen.findByText('The brief is not ready yet')).toBeInTheDocument();
    expect(
      screen.getAllByText(/Attach at least one approved product fact/).length,
    ).toBeGreaterThan(0);
    expect(toasts.error).toHaveBeenCalledWith(
      'The brief is not ready yet',
      expect.objectContaining({
        description: expect.stringContaining('approved product fact'),
      }),
    );
  });

  it('clears the validation summary once the brief is fixed', async () => {
    const user = userEvent.setup();
    mockDraftResponse(cleanDraft());
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    const checked = screen
      .getAllByRole('checkbox')
      .filter((box) => box.getAttribute('data-state') === 'checked');
    for (const box of checked) {
      await user.click(box);
    }
    await user.click(screen.getByRole('button', { name: /Generate draft/ }));
    await screen.findByText('The brief is not ready yet');

    // Re-attach one fact and generate again.
    await user.click(screen.getAllByRole('checkbox')[0]!);
    await user.click(screen.getByRole('button', { name: /Generate draft/ }));

    await waitFor(() =>
      expect(screen.queryByText('The brief is not ready yet')).not.toBeInTheDocument(),
    );
    expect(await screen.findByText('Generated draft')).toBeInTheDocument();
  });

  it('surfaces a generation failure without breaking the page', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(JSON.stringify({ error: 'The content brief is incomplete.' }), {
          status: 400,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    );
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    await user.click(screen.getByRole('button', { name: /Generate draft/ }));

    expect(await screen.findByText('Generation failed')).toBeInTheDocument();
    expect(screen.getByText('The content brief is incomplete.')).toBeInTheDocument();
  });

  it('recovers from a network error with an actionable message', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    render(<GenAiClient providerDescription="Deterministic template engine." />);

    await user.click(screen.getByRole('button', { name: /Generate draft/ }));

    expect(await screen.findByText(/Could not reach the drafting service/)).toBeInTheDocument();
  });
});
