import type { Metadata } from 'next';
import { Ban, ShieldCheck } from 'lucide-react';

import { PageBody, PageHeader } from '@/components/layout/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SyntheticNotice } from '@/components/shared/synthetic-badge';
import { PROHIBITED_CLAIM_RULES } from '@/lib/ai/guardrails';
import { getProviderStatus } from '@/lib/ai/provider';
import { GenAiClient } from './genai-client';

export const metadata: Metadata = {
  title: 'Governed GenAI Content Studio',
  description:
    'Draft marketing copy grounded in an approved-fact library, with claim tracing, prohibited-claim detection and mandatory human approval.',
};

export default function GenAiPage() {
  // Read on the server only: the API key never reaches the browser bundle.
  const provider = getProviderStatus();

  return (
    <>
      <PageHeader
        title="Governed GenAI Content Studio"
        description="Drafts marketing copy from an approved-fact library, traces every factual sentence back to its evidence, and blocks nine categories of prohibited claim. It has no publishing capability of any kind."
        showFilters={false}
      />

      <PageBody className="space-y-6">
        <div className="grid gap-4 lg:grid-cols-2">
          <Alert variant="info">
            <ShieldCheck aria-hidden="true" />
            <AlertTitle>Nothing here publishes anything</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                The studio drafts and checks. It cannot send an email, post to a channel, or schedule
                a release — that capability does not exist in the codebase, which is a stronger
                guarantee than a policy saying it should not.
              </p>
              <p>
                Approving a draft records a named reviewer, a timestamp and a written reason. The
                approved copy is then handed to the campaign system, where distribution is a
                separate, human-initiated step.
              </p>
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Ban className="h-4 w-4 shrink-0 text-brand-risk" aria-hidden="true" />
                What is blocked, and why
              </CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2.5">
                {PROHIBITED_CLAIM_RULES.map((rule) => (
                  <div key={rule.category}>
                    <dt className="flex items-center gap-2 text-xs font-semibold text-brand-navy">
                      {rule.label}
                      <span
                        className={
                          rule.severity === 'fail'
                            ? 'rounded bg-brand-risk/10 px-1 py-0.5 text-[10px] font-medium text-brand-risk'
                            : 'rounded bg-brand-gold/15 px-1 py-0.5 text-[10px] font-medium text-[#8A6412]'
                        }
                      >
                        {rule.severity === 'fail' ? 'Blocks approval' : 'Warns'}
                      </span>
                    </dt>
                    <dd className="mt-0.5 text-xs leading-relaxed text-muted-foreground text-pretty">
                      {rule.explanation}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        </div>

        <GenAiClient providerDescription={provider.description} />

        <SyntheticNotice>
          The approved-fact library, sources and verification dates are fictional and exist to
          demonstrate the grounding mechanism. Drafts produced here are demonstration output and
          must not be used as real CasaVida marketing copy. Drafts and approvals are stored in your
          browser only.
        </SyntheticNotice>
      </PageBody>
    </>
  );
}
