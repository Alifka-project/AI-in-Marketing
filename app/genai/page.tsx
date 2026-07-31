import type { Metadata } from 'next';
import { Ban, ShieldCheck } from 'lucide-react';

import { PageBody, PageHeader } from '@/components/layout/page-header';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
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

  const blocking = PROHIBITED_CLAIM_RULES.filter((rule) => rule.severity === 'fail').length;

  return (
    <>
      <PageHeader
        title="Governed GenAI Content Studio"
        description="Drafts marketing copy from an approved-fact library, traces every factual sentence back to its evidence, and blocks nine categories of prohibited claim. It has no publishing capability of any kind."
        showFilters={false}
      />

      <PageBody className="space-y-6">
        {/* A single compact assurance line, so the tool itself is the first
            thing on the page rather than the third. */}
        <Card className="border-brand-blue/25 bg-brand-blue/5">
          <CardContent className="flex flex-wrap items-start gap-x-3 gap-y-2 p-4">
            <ShieldCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue"
              aria-hidden="true"
            />
            <p className="min-w-0 flex-1 text-sm leading-relaxed text-brand-darkblue text-pretty">
              <span className="font-semibold">Nothing here publishes anything.</span> The studio
              drafts and checks — sending, posting and scheduling do not exist in this codebase,
              which is a stronger guarantee than a policy saying they should not be used. Approving
              a draft records a named reviewer, a timestamp and a written reason; distribution is a
              separate, human-initiated step in the campaign system.
            </p>
            <Badge variant="info" className="shrink-0">
              {blocking} blocking checks
            </Badge>
          </CardContent>
        </Card>

        {/* The tool */}
        <GenAiClient providerDescription={provider.description} />

        {/* Reference material, collapsed — useful, but it should not push the
            working interface below the fold. */}
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="flex items-center gap-2">
              <Ban className="h-4 w-4 shrink-0 text-brand-risk" aria-hidden="true" />
              What is blocked, and why
            </CardTitle>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Nine categories are checked on every draft before a reviewer sees it. Seven block
              approval outright; two raise a warning for a human to judge.
            </p>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {PROHIBITED_CLAIM_RULES.map((rule) => (
                <AccordionItem key={rule.category} value={rule.category}>
                  <AccordionTrigger>
                    <span className="flex min-w-0 flex-1 items-center gap-2 pr-2 text-left">
                      <span className="min-w-0 flex-1 truncate">{rule.label}</span>
                      <Badge
                        variant={rule.severity === 'fail' ? 'risk' : 'warning'}
                        className="shrink-0"
                      >
                        {rule.severity === 'fail' ? 'Blocks approval' : 'Warns'}
                      </Badge>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-muted-foreground text-pretty">
                    {rule.explanation}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>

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
