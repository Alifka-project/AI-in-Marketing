import type { Metadata } from 'next';
import { Scale, ShieldAlert } from 'lucide-react';

import { PageBody, PageHeader } from '@/components/layout/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { SyntheticNotice } from '@/components/shared/synthetic-badge';
import {
  FRAMEWORK_ALIGNMENT,
  GOVERNANCE_RISKS,
  LEGAL_NOTICE,
  RELEASE_GATES,
} from '@/data/governance';
import { GovernanceClient } from './governance-client';

export const metadata: Metadata = {
  title: 'Responsible AI & Risk Register',
  description:
    'Twelve responsible-AI risks with preventive and detective controls, named owners, review dates and six release gates.',
};

export default function GovernancePage() {
  const critical = GOVERNANCE_RISKS.filter((risk) => risk.rating === 'critical').length;
  const high = GOVERNANCE_RISKS.filter((risk) => risk.rating === 'high').length;
  const open = GOVERNANCE_RISKS.filter((risk) => risk.status === 'open').length;
  const gatesMet = RELEASE_GATES.filter((gate) => gate.status === 'met').length;

  return (
    <>
      <PageHeader
        title="Responsible AI & Risk Register"
        description="What could go wrong with this platform, what stops it, who owns it, and what still has to be true before any of it touches a real customer."
        showFilters={false}
      />

      <PageBody className="space-y-8">
        {/* Summary */}
        <section aria-label="Governance summary">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Risks tracked', value: GOVERNANCE_RISKS.length, tone: 'default' },
              { label: 'Critical rating', value: critical, tone: 'risk' },
              { label: 'High rating', value: high, tone: 'risk' },
              {
                label: 'Gates fully met',
                value: `${gatesMet} / ${RELEASE_GATES.length}`,
                tone: gatesMet === RELEASE_GATES.length ? 'success' : 'warning',
              },
            ].map((item) => (
              <Card key={item.label}>
                <CardContent className="p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {item.label}
                  </p>
                  <p
                    className={`tabular mt-1.5 text-2xl font-semibold leading-none ${
                      item.tone === 'risk'
                        ? 'text-brand-risk'
                        : item.tone === 'success'
                          ? 'text-brand-success'
                          : item.tone === 'warning'
                            ? 'text-brand-gold'
                            : 'text-brand-navy'
                    }`}
                  >
                    {item.value}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Legal notice — deliberately prominent */}
        <Alert variant="warning">
          <ShieldAlert aria-hidden="true" />
          <AlertTitle>This platform does not establish legal compliance</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>{LEGAL_NOTICE}</p>
            <p>
              {open} risk{open === 1 ? ' remains' : 's remain'} formally open, and{' '}
              {RELEASE_GATES.length - gatesMet} of {RELEASE_GATES.length} release gates are not
              fully met. Both are stated here rather than smoothed over: a governance page that
              reports everything as green is not doing its job.
            </p>
          </AlertDescription>
        </Alert>

        {/* Framework alignment */}
        <section aria-labelledby="frameworks-heading">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle id="frameworks-heading" className="flex items-center gap-2">
                <Scale className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                Framework alignment
              </CardTitle>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Which external framework shaped which part of the design. This is a statement of
                intent and influence, not a claim of conformity.
              </p>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 lg:grid-cols-2">
                {FRAMEWORK_ALIGNMENT.map((framework) => (
                  <div key={framework.name} className="rounded-lg border border-border p-3.5">
                    <dt>
                      <span className="block text-sm font-semibold text-brand-navy text-pretty">
                        {framework.name}
                      </span>
                      <Badge variant="secondary" className="mt-1.5">
                        {framework.scope}
                      </Badge>
                    </dt>
                    <dd className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
                      {framework.howUsed}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </section>

        <GovernanceClient risks={GOVERNANCE_RISKS} gates={RELEASE_GATES} />

        <SyntheticNotice>
          The risk register, control descriptions, owners and gate statuses describe this
          demonstration application built on synthetic data. They are illustrative of how a
          responsible-AI programme could be structured, and are not a compliance assessment of any
          real CasaVida system.
        </SyntheticNotice>
      </PageBody>
    </>
  );
}
