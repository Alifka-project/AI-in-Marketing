import type {
  AuditEvent,
  CustomerDecision,
  ExperimentDecision,
  GenAiDraft,
  InitiativeStatus,
} from '@/types';

/**
 * Demo persistence layer.
 *
 * Everything a user does in a session — approvals, overrides, portfolio
 * decisions, content drafts — is written through this interface. The default
 * implementation stores to `localStorage`, which is enough for a demonstration
 * and needs no database.
 *
 * The point of the abstraction is the migration path: swapping in a Postgres or
 * Prisma-backed implementation means writing one new class against this
 * interface. No component or page touches storage directly.
 */

export interface PortfolioDecisionRecord {
  initiativeId: string;
  status: InitiativeStatus;
  reason: string;
  decidedBy: string;
  decidedAt: string;
}

export interface DemoState {
  customerDecisions: Record<string, CustomerDecision>;
  portfolioDecisions: Record<string, PortfolioDecisionRecord>;
  experimentDecisions: Record<string, ExperimentDecision>;
  drafts: GenAiDraft[];
  auditEvents: AuditEvent[];
}

export const EMPTY_STATE: DemoState = {
  customerDecisions: {},
  portfolioDecisions: {},
  experimentDecisions: {},
  drafts: [],
  auditEvents: [],
};

export interface DemoRepository {
  load(): DemoState;
  save(state: DemoState): void;
  clear(): void;
}

const STORAGE_KEY = 'casavida:demo-state:v1';

/**
 * Guarded so it degrades quietly: private browsing, disabled storage and
 * corrupted JSON all fall back to an empty state rather than breaking the page.
 */
export class LocalStorageRepository implements DemoRepository {
  load(): DemoState {
    if (typeof window === 'undefined') return EMPTY_STATE;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return EMPTY_STATE;
      const parsed = JSON.parse(raw) as Partial<DemoState>;
      return {
        customerDecisions: parsed.customerDecisions ?? {},
        portfolioDecisions: parsed.portfolioDecisions ?? {},
        experimentDecisions: parsed.experimentDecisions ?? {},
        drafts: parsed.drafts ?? [],
        auditEvents: parsed.auditEvents ?? [],
      };
    } catch {
      return EMPTY_STATE;
    }
  }

  save(state: DemoState): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full or blocked. The session continues in memory; only
      // persistence across a reload is lost.
    }
  }

  clear(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing to do — the in-memory state is reset by the caller regardless.
    }
  }
}

/** In-memory implementation, used by tests and server-side rendering. */
export class InMemoryRepository implements DemoRepository {
  private state: DemoState = EMPTY_STATE;

  load(): DemoState {
    return this.state;
  }

  save(state: DemoState): void {
    this.state = state;
  }

  clear(): void {
    this.state = EMPTY_STATE;
  }
}

export const demoRepository: DemoRepository =
  typeof window === 'undefined' ? new InMemoryRepository() : new LocalStorageRepository();

/* -------------------------------------------------------------------------- */
/* Audit helpers                                                              */
/* -------------------------------------------------------------------------- */

let auditCounter = 0;

/**
 * Build an audit event.
 *
 * `timestamp` is injected rather than read from the clock so callers stay
 * testable and so server-rendered content never depends on render time.
 */
export function createAuditEvent(
  input: Omit<AuditEvent, 'id' | 'timestamp'> & { timestamp?: string },
): AuditEvent {
  auditCounter += 1;
  return {
    ...input,
    id: `audit-${Date.now().toString(36)}-${auditCounter}`,
    timestamp: input.timestamp ?? new Date().toISOString(),
  };
}
