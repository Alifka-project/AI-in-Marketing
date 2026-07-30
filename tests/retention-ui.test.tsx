// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders as render } from './render';
import { RetentionClient } from '@/app/retention/retention-client';
import { RETENTION_QUEUE } from '@/data/customers';
import { NEXT_BEST_ACTION_LABELS } from '@/lib/analytics/next-best-action';

/**
 * Interactive verification of the retention workbench.
 *
 * The controls that matter here are the ones that stop something happening:
 * holdout protection, consent suppression, and the mandatory justification on
 * every human override.
 */

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn() }));
vi.mock('sonner', () => ({ toast: toasts }));

afterEach(() => {
  cleanup();
  Object.values(toasts).forEach((fn) => fn.mockClear());
});

/** Open the detail panel for a specific customer id. */
async function openCustomer(user: ReturnType<typeof userEvent.setup>, customerId: string) {
  const row = screen.getAllByRole('row').find((candidate) =>
    within(candidate).queryByText(customerId),
  );
  if (!row) throw new Error(`Customer ${customerId} is not on the current page`);
  await user.click(within(row).getByRole('button', { name: 'Review' }));
  return screen.findByRole('dialog');
}

const firstActionable = RETENTION_QUEUE.find(
  (customer) => customer.recommendation.requiresHumanApproval && !customer.holdout,
)!;
const firstHoldout = RETENTION_QUEUE.find((customer) => customer.holdout)!;
const firstSuppressed = RETENTION_QUEUE.find(
  (customer) =>
    customer.recommendation.action === 'suppressed-consent-or-cap' && !customer.holdout,
)!;

describe('retention queue', () => {
  it('renders ranked by contribution value at risk', () => {
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    const rows = screen.getAllByRole('row').slice(1); // drop the header row
    expect(rows.length).toBeGreaterThan(0);
    // The top-ranked customer is the highest value at risk in the whole queue.
    expect(within(rows[0]!).getByText(RETENTION_QUEUE[0]!.id)).toBeInTheDocument();
  });

  it('paginates rather than dumping 48 rows on the page', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    expect(screen.getAllByRole('row').slice(1)).toHaveLength(10);

    await user.click(screen.getByRole('button', { name: /Next/ }));
    await waitFor(() =>
      expect(screen.getByText(/Showing 11–20 of/)).toBeInTheDocument(),
    );
  });

  it('filters to suppressed recommendations', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    await user.click(screen.getByLabelText('Filter by recommended action'));
    await user.click(await screen.findByRole('option', { name: 'Suppressed' }));

    await waitFor(() => {
      const rows = screen.getAllByRole('row').slice(1);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(
          within(row).getByText(NEXT_BEST_ACTION_LABELS['suppressed-consent-or-cap']),
        ).toBeInTheDocument();
      }
    });
  });

  it('shows an empty state instead of a blank table when nothing matches', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    await user.type(screen.getByLabelText('Search customers'), 'zzzz-no-such-customer');

    expect(await screen.findByText(/No customers match these filters/)).toBeInTheDocument();
    // An empty queue is explained as a legitimate outcome, not an error.
    expect(screen.getByText(/legitimate result/)).toBeInTheDocument();
  });
});

describe('customer decision panel', () => {
  it('explains the score with contributing factors', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    const panel = await openCustomer(user, RETENTION_QUEUE[0]!.id);

    expect(within(panel).getByText(/Why this score/i)).toBeInTheDocument();
    expect(within(panel).getByText(/Contribution at risk/i)).toBeInTheDocument();
    expect(within(panel).getByText(/Decision history/i)).toBeInTheDocument();
  });

  it('offers no action buttons for a holdout customer', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    // Holdout customers may be on a later page; search narrows to them directly.
    await user.type(screen.getByLabelText('Search customers'), firstHoldout.id);
    const panel = await openCustomer(user, firstHoldout.id);

    // The phrase appears both as a status badge and in the explanatory notice.
    expect(within(panel).getAllByText(/Holdout control/).length).toBeGreaterThan(0);
    expect(within(panel).queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Suppress' })).not.toBeInTheDocument();
    expect(within(panel).getByText(/cannot be overridden here/)).toBeInTheDocument();
  });

  it('shows the guardrail that suppressed a recommendation', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    await user.type(screen.getByLabelText('Search customers'), firstSuppressed.id);
    const panel = await openCustomer(user, firstSuppressed.id);

    expect(within(panel).getByText(/Guardrail applied:/)).toBeInTheDocument();
    expect(within(panel).getByText(/Policy decision/)).toBeInTheDocument();
  });

  it('requires a justification before recording an approval', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    await user.type(screen.getByLabelText('Search customers'), firstActionable.id);
    const panel = await openCustomer(user, firstActionable.id);
    await user.click(within(panel).getByRole('button', { name: 'Approve' }));

    const dialogs = await screen.findAllByRole('dialog');
    const confirm = dialogs[dialogs.length - 1]!;
    await user.click(within(confirm).getByRole('button', { name: 'Approve' }));

    expect(await within(confirm).findByText(/at least 20 characters/i)).toBeInTheDocument();
    expect(window.localStorage.getItem('casavida:demo-state:v1')).toBeNull();
  });

  it('records an approval with an audit event', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    await user.type(screen.getByLabelText('Search customers'), firstActionable.id);
    const panel = await openCustomer(user, firstActionable.id);
    await user.click(within(panel).getByRole('button', { name: 'Approve' }));

    const dialogs = await screen.findAllByRole('dialog');
    const confirm = dialogs[dialogs.length - 1]!;
    await user.type(
      within(confirm).getByLabelText(/^Justification/),
      'Contribution value at risk justifies the cost and the reason code matches the treatment.',
    );
    await user.click(within(confirm).getByRole('button', { name: 'Approve' }));

    await waitFor(() => expect(toasts.success).toHaveBeenCalled());

    const stored = JSON.parse(window.localStorage.getItem('casavida:demo-state:v1') ?? '{}');
    expect(stored.customerDecisions[firstActionable.id]).toMatchObject({
      status: 'approved',
      action: firstActionable.recommendation.action,
    });
    expect(stored.auditEvents[0]).toMatchObject({
      domain: 'retention',
      action: 'Recommendation approved',
    });
  });

  it('records an override with the before and after action', async () => {
    const user = userEvent.setup();
    render(<RetentionClient customers={RETENTION_QUEUE} />);

    await user.type(screen.getByLabelText('Search customers'), firstActionable.id);
    const panel = await openCustomer(user, firstActionable.id);
    await user.click(within(panel).getByRole('button', { name: 'Suppress' }));

    const dialogs = await screen.findAllByRole('dialog');
    const confirm = dialogs[dialogs.length - 1]!;
    await user.type(
      within(confirm).getByLabelText(/^Justification/),
      'Customer has an unresolved billing complaint; no marketing until it is closed.',
    );
    await user.click(within(confirm).getByRole('button', { name: 'Suppress' }));

    await waitFor(() => expect(toasts.success).toHaveBeenCalled());

    const stored = JSON.parse(window.localStorage.getItem('casavida:demo-state:v1') ?? '{}');
    expect(stored.customerDecisions[firstActionable.id].status).toBe('suppressed');
    expect(stored.auditEvents[0]).toMatchObject({
      action: 'Action suppressed',
      previousValue: firstActionable.recommendation.action,
      newValue: 'suppressed-consent-or-cap',
    });
  });
});
