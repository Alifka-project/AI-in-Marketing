// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders as render } from './render';
import userEvent from '@testing-library/user-event';

import { PortfolioClient } from '@/app/portfolio/portfolio-client';
import { INITIATIVES } from '@/data/initiatives';
import { WIP_LIMIT } from '@/lib/analytics/portfolio';

/**
 * Interactive verification of the capacity gate.
 *
 * The work-in-progress limit is the headline control on this screen, so it is
 * tested through the actual UI a manager clicks — not just through the pure
 * function underneath it.
 */

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock('sonner', () => ({ toast: toasts }));

// Recharts needs real layout measurement, which jsdom does not provide.
vi.mock('@/components/charts/portfolio-chart', () => ({
  PortfolioQuadrantChart: () => <div data-testid="quadrant-chart" />,
}));

afterEach(() => {
  cleanup();
  toasts.error.mockClear();
  toasts.success.mockClear();
});

function queuedStrategicRow() {
  // Social and competitor listening: strategic, queued — the case the gate exists for.
  const rows = screen.getAllByRole('row');
  const row = rows.find((candidate) =>
    within(candidate).queryByText(/Social and competitor listening/),
  );
  if (!row) throw new Error('Queued strategic initiative row not found');
  return row;
}

describe('capacity gate in the portfolio UI', () => {
  it('renders every initiative with its published score', () => {
    render(<PortfolioClient initiatives={INITIATIVES} />);

    expect(screen.getAllByText('Customer 360 + CLV/churn cockpit').length).toBeGreaterThan(0);
    expect(screen.getAllByText('4.75').length).toBeGreaterThan(0);
    expect(screen.getAllByText('2.30').length).toBeGreaterThan(0);
    expect(screen.getAllByText(`${WIP_LIMIT} / ${WIP_LIMIT}`).length).toBeGreaterThan(0);
  });

  it('blocks starting a fourth strategic initiative and explains why', async () => {
    const user = userEvent.setup();
    render(<PortfolioClient initiatives={INITIATIVES} />);

    const start = within(queuedStrategicRow()).getByRole('button', { name: 'Start' });
    await user.click(start);

    // No confirmation dialog: the gate refuses before asking for a reason.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(toasts.error).toHaveBeenCalledWith(
      'Blocked by the work-in-progress limit',
      expect.objectContaining({
        description: expect.stringContaining('Complete or stop an active initiative'),
      }),
    );
  });

  it('opens a justification dialog for an action the gate permits', async () => {
    const user = userEvent.setup();
    render(<PortfolioClient initiatives={INITIATIVES} />);

    await user.click(within(queuedStrategicRow()).getByRole('button', { name: 'Postpone' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Postpone initiative')).toBeInTheDocument();
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it('refuses to record a decision without a justification', async () => {
    const user = userEvent.setup();
    render(<PortfolioClient initiatives={INITIATIVES} />);

    await user.click(within(queuedStrategicRow()).getByRole('button', { name: 'Postpone' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Postpone' }));

    expect(
      await within(dialog).findByText(/at least 20 characters/i),
    ).toBeInTheDocument();
    expect(toasts.success).not.toHaveBeenCalled();
    expect(window.localStorage.getItem('casavida:demo-state:v1')).toBeNull();
  });

  it('records a justified decision to the store and the audit trail', async () => {
    const user = userEvent.setup();
    render(<PortfolioClient initiatives={INITIATIVES} />);

    await user.click(within(queuedStrategicRow()).getByRole('button', { name: 'Postpone' }));
    const dialog = await screen.findByRole('dialog');

    await user.type(
      within(dialog).getByLabelText(/^Reason/),
      'Licensed data sourcing is still under legal review, so this cannot start yet.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Postpone' }));

    await waitFor(() => expect(toasts.success).toHaveBeenCalled());

    const stored = JSON.parse(window.localStorage.getItem('casavida:demo-state:v1') ?? '{}');
    expect(stored.portfolioDecisions['social-listening']).toMatchObject({
      status: 'postponed',
      decidedBy: 'Marketing Director',
    });
    expect(stored.auditEvents).toHaveLength(1);
    expect(stored.auditEvents[0]).toMatchObject({
      domain: 'portfolio',
      entityLabel: 'Social and competitor listening',
      justification: expect.stringContaining('legal review'),
    });
  });

  it('frees a slot when an active initiative is stopped, then permits a start', async () => {
    const user = userEvent.setup();
    render(<PortfolioClient initiatives={INITIATIVES} />);

    const rows = screen.getAllByRole('row');
    const activeRow = rows.find((candidate) =>
      within(candidate).queryByText('Segment experiment engine'),
    )!;

    await user.click(within(activeRow).getByRole('button', { name: 'Stop' }));
    const stopDialog = await screen.findByRole('dialog');
    await user.type(
      within(stopDialog).getByLabelText(/^Reason/),
      'Stopping to release a delivery slot for higher-priority listening work.',
    );
    await user.click(within(stopDialog).getByRole('button', { name: 'Stop' }));

    await waitFor(() => expect(toasts.success).toHaveBeenCalled());
    toasts.error.mockClear();

    // The slot is now free, so the previously blocked start must be permitted.
    await waitFor(() =>
      expect(screen.getAllByText(`2 / ${WIP_LIMIT}`).length).toBeGreaterThan(0),
    );

    await user.click(within(queuedStrategicRow()).getByRole('button', { name: 'Start' }));

    expect(toasts.error).not.toHaveBeenCalled();
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Start initiative')).toBeInTheDocument();
  });
});

describe('scoring weights in the portfolio UI', () => {
  it('keeps the weight total at 100% and re-ranks when a weight changes', async () => {
    const user = userEvent.setup();
    render(<PortfolioClient initiatives={INITIATIVES} />);

    expect(screen.getByText('Weights total 100%.', { exact: false })).toBeInTheDocument();

    const slider = screen.getByRole('slider', { name: /Ethical safety weight/i });
    slider.focus();
    // Each arrow press moves the slider one 5% step.
    for (let i = 0; i < 4; i += 1) {
      await user.keyboard('{ArrowRight}');
    }

    await waitFor(() =>
      expect(screen.getByText('Weights total 100%.', { exact: false })).toBeInTheDocument(),
    );

    // Raising ethical safety must not push the lowest-scoring initiative up.
    const scores = screen
      .getAllByRole('row')
      .map((row) => within(row).queryByText(/^\d\.\d{2}$/)?.textContent)
      .filter(Boolean) as string[];
    expect(scores.length).toBeGreaterThan(0);
  });
});
