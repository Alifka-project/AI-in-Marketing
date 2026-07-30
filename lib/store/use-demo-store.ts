'use client';

import { useCallback, useEffect, useState } from 'react';

import type {
  AuditEvent,
  CustomerDecision,
  ExperimentDecision,
  GenAiDraft,
} from '@/types';
import { SEED_AUDIT_EVENTS } from '@/data/alerts';
import {
  createAuditEvent,
  demoRepository,
  EMPTY_STATE,
  type DemoState,
  type PortfolioDecisionRecord,
} from './repository';

/**
 * React binding for the demo repository.
 *
 * State is hydrated after mount rather than during render: reading
 * `localStorage` while rendering would produce a server/client mismatch, and
 * the `hydrated` flag lets callers show a skeleton until real data arrives.
 */
export function useDemoStore() {
  const [state, setState] = useState<DemoState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(demoRepository.load());
    setHydrated(true);
  }, []);

  const commit = useCallback((next: DemoState) => {
    setState(next);
    demoRepository.save(next);
  }, []);

  const recordAudit = useCallback(
    (event: Omit<AuditEvent, 'id' | 'timestamp'> & { timestamp?: string }) => {
      const next = demoRepository.load();
      const audited: DemoState = {
        ...next,
        auditEvents: [createAuditEvent(event), ...next.auditEvents],
      };
      commit(audited);
      return audited;
    },
    [commit],
  );

  const saveCustomerDecision = useCallback(
    (decision: CustomerDecision, auditAction: string, previousValue?: string) => {
      const current = demoRepository.load();
      commit({
        ...current,
        customerDecisions: { ...current.customerDecisions, [decision.customerId]: decision },
        auditEvents: [
          createAuditEvent({
            domain: 'retention',
            entityId: decision.customerId,
            entityLabel: `Customer ${decision.customerId}`,
            action: auditAction,
            actor: decision.decidedBy,
            justification: decision.justification,
            previousValue,
            newValue: decision.action,
            timestamp: decision.decidedAt,
          }),
          ...current.auditEvents,
        ],
      });
    },
    [commit],
  );

  const savePortfolioDecision = useCallback(
    (
      decision: PortfolioDecisionRecord,
      entityLabel: string,
      auditAction: string,
      previousValue: string,
    ) => {
      const current = demoRepository.load();
      commit({
        ...current,
        portfolioDecisions: {
          ...current.portfolioDecisions,
          [decision.initiativeId]: decision,
        },
        auditEvents: [
          createAuditEvent({
            domain: 'portfolio',
            entityId: decision.initiativeId,
            entityLabel,
            action: auditAction,
            actor: decision.decidedBy,
            justification: decision.reason,
            previousValue,
            newValue: decision.status,
            timestamp: decision.decidedAt,
          }),
          ...current.auditEvents,
        ],
      });
    },
    [commit],
  );

  const saveExperimentDecision = useCallback(
    (decision: ExperimentDecision, entityLabel: string, previousValue: string) => {
      const current = demoRepository.load();
      commit({
        ...current,
        experimentDecisions: {
          ...current.experimentDecisions,
          [decision.experimentId]: decision,
        },
        auditEvents: [
          createAuditEvent({
            domain: 'experiments',
            entityId: decision.experimentId,
            entityLabel,
            action: `Decision recorded: ${decision.decision}`,
            actor: decision.decidedBy,
            justification: decision.justification,
            previousValue,
            newValue: decision.decision,
            timestamp: decision.decidedAt,
          }),
          ...current.auditEvents,
        ],
      });
    },
    [commit],
  );

  const saveDraft = useCallback(
    (draft: GenAiDraft, auditAction: string, justification: string, actor: string) => {
      const current = demoRepository.load();
      const existing = current.drafts.filter((item) => item.id !== draft.id);
      commit({
        ...current,
        drafts: [draft, ...existing].slice(0, 40),
        auditEvents: [
          createAuditEvent({
            domain: 'genai',
            entityId: draft.id,
            entityLabel: `${draft.request.channel} draft v${draft.version}`,
            action: auditAction,
            actor,
            justification,
            newValue: draft.status,
            timestamp: draft.reviewedAt ?? draft.createdAt,
          }),
          ...current.auditEvents,
        ],
      });
    },
    [commit],
  );

  const reset = useCallback(() => {
    demoRepository.clear();
    setState(EMPTY_STATE);
  }, []);

  /** Session events first, then the pre-existing seeded history. */
  const auditTrail: AuditEvent[] = [...state.auditEvents, ...SEED_AUDIT_EVENTS];

  return {
    state,
    hydrated,
    auditTrail,
    recordAudit,
    saveCustomerDecision,
    savePortfolioDecision,
    saveExperimentDecision,
    saveDraft,
    reset,
  };
}
