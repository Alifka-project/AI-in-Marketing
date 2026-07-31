'use client';

import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  BadgeCheck,
  CircleCheck,
  CircleMinus,
  CircleX,
  Clock,
  Cpu,
  FileText,
  History,
  Link2,
  Loader2,
  PenLine,
  RefreshCw,
  Send,
  Sparkles,
  TriangleAlert,
  Undo2,
} from 'lucide-react';
import { toast } from 'sonner';

import type { CheckStatus, GenAiDraft } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { GenAiBriefForm } from '@/components/forms/genai-form';
import { LANGUAGES, DEFAULT_PROHIBITED_CLAIMS } from '@/data/approved-facts';
import { canApprove, draftOverallStatus } from '@/lib/ai/evaluate';
import { useDemoStore } from '@/lib/store/use-demo-store';
import { formatDateTime } from '@/lib/format';
import { genAiRequestSchema, type GenAiRequestInput } from '@/lib/validation/schemas';
import { cn } from '@/lib/utils';

const REVIEWER = 'Elena Marí';

const CHECK_ICONS: Record<CheckStatus, typeof CircleCheck> = {
  pass: CircleCheck,
  warning: TriangleAlert,
  fail: CircleX,
  'not-applicable': CircleMinus,
};

const CHECK_STYLES: Record<CheckStatus, { text: string; badge: 'success' | 'warning' | 'risk' | 'muted' }> = {
  pass: { text: 'text-brand-success', badge: 'success' },
  warning: { text: 'text-brand-gold', badge: 'warning' },
  fail: { text: 'text-brand-risk', badge: 'risk' },
  'not-applicable': { text: 'text-muted-foreground', badge: 'muted' },
};

const CHECK_LABELS: Record<CheckStatus, string> = {
  pass: 'Pass',
  warning: 'Warning',
  fail: 'Fail',
  'not-applicable': 'N/A',
};

export function GenAiClient({ providerDescription }: { providerDescription: string }) {
  const { state, hydrated, auditTrail, saveDraft } = useDemoStore();

  const [draft, setDraft] = useState<GenAiDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [fallbackNote, setFallbackNote] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editBody, setEditBody] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [prohibited, setProhibited] = useState<string[]>([...DEFAULT_PROHIBITED_CLAIMS]);
  const [review, setReview] = useState<{ decision: 'approve' | 'reject' } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewer, setReviewer] = useState(REVIEWER);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const form = useForm<GenAiRequestInput>({
    resolver: zodResolver(genAiRequestSchema),
    defaultValues: {
      country: 'ES',
      language: 'en',
      segmentId: 'core-value-loyalists',
      objective: 'retention',
      channel: 'email',
      productCategory: 'Furniture',
      approvedFactIds: ['fact-oak-range', 'fact-delivery-service'],
      sustainabilityFactIds: ['sfact-fsc-timber'],
      toneOfVoice: 'Warm, plain-spoken and unhurried',
      prohibitedClaims: [...DEFAULT_PROHIBITED_CLAIMS],
      callToAction: 'Explore the collection whenever it suits you.',
    },
  });

  /**
   * Validation failures used to be silent from the Generate button's point of
   * view: the only feedback was a field error rendered far up a long scrolling
   * form, so pressing Generate looked like it did nothing at all. Now the
   * failure is announced, summarised next to the button, and the first invalid
   * field is scrolled into view and focused.
   */
  const onInvalid = () => {
    const messages = Object.values(form.formState.errors)
      .map((entry) => (entry && 'message' in entry ? String(entry.message) : ''))
      .filter(Boolean);

    setValidationErrors(messages);
    setError(null);

    toast.error('The brief is not ready yet', {
      description:
        messages[0] ?? 'Some required fields are missing. Check the highlighted items above.',
    });

    const firstInvalid = document.querySelector<HTMLElement>('[data-invalid="true"], [aria-invalid="true"]');
    firstInvalid?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    firstInvalid?.focus?.({ preventScroll: true });
  };

  const generate = form.handleSubmit(async (values) => {
    setLoading(true);
    setError(null);
    setValidationErrors([]);
    setFallbackNote(null);
    setEditing(false);

    try {
      const response = await fetch('/api/genai/draft', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...values,
          prohibitedClaims: prohibited.filter((claim) => claim.trim().length > 0),
        }),
      });

      const payload = (await response.json()) as {
        draft?: GenAiDraft;
        error?: string;
        fallbackReason?: string | null;
      };

      if (!response.ok || !payload.draft) {
        setError(payload.error ?? 'Draft generation failed. Please try again.');
        return;
      }

      const nextVersion = draft ? draft.version + 1 : 1;
      const generated: GenAiDraft = { ...payload.draft, version: nextVersion };

      setDraft(generated);
      setEditBody(generated.body);
      setEditSubject(generated.subject ?? '');
      setFallbackNote(payload.fallbackReason ?? null);

      saveDraft(
        generated,
        `Draft generated (v${nextVersion})`,
        `Brief: ${values.objective} · ${values.channel} · ${values.language.toUpperCase()} · ${values.country}. Engine: ${generated.engine}.`,
        REVIEWER,
      );

      const status = draftOverallStatus(generated);
      if (status === 'fail') {
        toast.error('Draft generated with failing checks', {
          description: 'One or more guardrails failed. The draft cannot be approved as it stands.',
        });
      } else {
        toast.success(`Draft v${nextVersion} generated`, {
          description: 'Review the evidence trail and compliance checks before approving.',
        });
      }
    } catch {
      setError(
        'Could not reach the drafting service. Check your connection and try again — the template engine runs locally and does not need an external API.',
      );
    } finally {
      setLoading(false);
    }
  }, onInvalid);

  const applyEdit = () => {
    if (!draft) return;
    const edited: GenAiDraft = {
      ...draft,
      subject: editSubject || null,
      body: editBody,
      version: draft.version + 1,
    };
    setDraft(edited);
    setEditing(false);
    saveDraft(
      edited,
      `Draft edited (v${edited.version})`,
      'Copy edited by the reviewer before approval. Guardrail checks shown reflect the generated version — regenerate to re-run them against the edited text.',
      reviewer,
    );
    toast.info(`Edit saved as v${edited.version}`, {
      description:
        'Checks were run against the generated text. Regenerate to re-validate the edited copy.',
    });
  };

  const submitReview = () => {
    if (!draft) return;

    if (reviewNote.trim().length < 10) {
      setReviewError('Record why this draft was approved or rejected — at least 10 characters.');
      return;
    }
    if (reviewer.trim().length < 2) {
      setReviewError('Record who is making this decision.');
      return;
    }

    const approval = canApprove(draft);
    if (review?.decision === 'approve' && !approval.allowed) {
      setReviewError(approval.reason);
      return;
    }

    const reviewed: GenAiDraft = {
      ...draft,
      status: review?.decision === 'approve' ? 'approved' : 'rejected',
      reviewer: reviewer.trim(),
      reviewedAt: new Date().toISOString(),
      reviewNote: reviewNote.trim(),
    };

    setDraft(reviewed);
    saveDraft(
      reviewed,
      review?.decision === 'approve' ? 'Draft approved' : 'Draft rejected',
      reviewNote.trim(),
      reviewer.trim(),
    );

    setReview(null);
    setReviewNote('');
    setReviewError(null);

    if (review?.decision === 'approve') {
      toast.success('Draft approved', {
        description:
          'Approval recorded against your name. Nothing has been published — distribution happens in the campaign system.',
      });
    } else {
      toast.info('Draft rejected', { description: 'Rejection and reasoning written to the audit trail.' });
    }
  };

  const genaiAudit = auditTrail.filter((event) => event.domain === 'genai');
  const language = LANGUAGES.find((item) => item.id === form.watch('language'));
  const overall = draft ? draftOverallStatus(draft) : null;
  const approval = draft ? canApprove(draft) : null;

  // Layout note: plain `lg:grid-cols-3` + col-span rather than an arbitrary
  // `grid-cols-[minmax(...)_...]` value. Tailwind did not emit the arbitrary
  // class (commas inside `minmax()` within a class name), so the layout
  // silently collapsed to one column and pushed the output panel below the
  // fold — a failure with no error anywhere to point at it.
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Brief */}
      <Card className="h-fit lg:col-span-1 lg:sticky lg:top-20">
        <CardHeader className="pb-3">
          <CardTitle>Content brief</CardTitle>
          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
            <Cpu className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-teal" aria-hidden="true" />
            <span>{providerDescription}</span>
          </p>
        </CardHeader>
        <CardContent>
          <FormProvider {...form}>
            <form onSubmit={generate} noValidate>
              <GenAiBriefForm prohibited={prohibited} onProhibitedChange={setProhibited} />

              {/* Error summary sits with the button that triggered it, so the
                  reason a click did nothing is never off-screen. */}
              {validationErrors.length > 0 && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-brand-risk/30 bg-brand-risk/5 p-3"
                >
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-risk">
                    <CircleX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    The brief is not ready yet
                  </p>
                  <ul className="mt-1.5 space-y-1">
                    {validationErrors.map((message) => (
                      <li key={message} className="text-xs leading-relaxed text-brand-risk">
                        {message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button type="submit" className="mt-4 w-full" disabled={loading} size="lg">
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Generating…
                  </>
                ) : (
                  <>
                    <Sparkles aria-hidden="true" />
                    {draft ? 'Regenerate draft' : 'Generate draft'}
                  </>
                )}
              </Button>

              <p className="mt-2 text-center text-[11px] leading-relaxed text-muted-foreground">
                Generating never publishes. Every draft requires a named human reviewer.
              </p>
            </form>
          </FormProvider>
        </CardContent>
      </Card>

      {/* Output */}
      <div className="min-w-0 space-y-4 lg:col-span-2">
        {error && (
          <Card className="border-brand-risk/30 bg-brand-risk/5">
            <CardContent className="flex items-start gap-2.5 p-4">
              <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-brand-risk" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-brand-risk">Generation failed</p>
                <p className="mt-1 text-sm leading-relaxed text-foreground/80">{error}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {loading && !draft && (
          <Card>
            <CardContent className="space-y-3 p-5">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </CardContent>
          </Card>
        )}

        {!draft && !loading && (
          <Card className="border-dashed">
            <CardContent className="px-6 py-14 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-navy/5">
                <FileText className="h-6 w-6 text-brand-navy/60" aria-hidden="true" />
              </span>
              <p className="mt-4 text-base font-semibold text-brand-navy">No draft yet</p>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground text-pretty">
                Complete the brief on the left and generate a draft. Every factual sentence is
                traced back to the approved facts you attached, and nine categories of prohibited
                claim are checked before you ever see it.
              </p>

              <ol className="mx-auto mt-6 grid max-w-lg gap-2.5 text-left sm:grid-cols-3">
                {[
                  { n: 1, t: 'Attach evidence', d: 'Pick the approved facts the copy may rely on.' },
                  { n: 2, t: 'Generate', d: 'Draft and guardrails run in one step.' },
                  { n: 3, t: 'Review', d: 'A named human approves or rejects.' },
                ].map((step) => (
                  <li key={step.n} className="rounded-lg border border-border bg-muted/30 p-3">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-teal text-[11px] font-semibold text-white">
                      {step.n}
                    </span>
                    <span className="mt-2 block text-xs font-medium text-brand-navy">
                      {step.t}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">
                      {step.d}
                    </span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        )}

        {draft && (
          <>
            {/* Status strip */}
            <Card
              className={cn(
                overall === 'fail' && 'border-brand-risk/30',
                overall === 'warning' && 'border-brand-gold/40',
                overall === 'pass' && 'border-brand-success/30',
              )}
            >
              <CardContent className="flex flex-wrap items-center gap-2 p-3.5">
                <Badge variant={draft.status === 'approved' ? 'success' : draft.status === 'rejected' ? 'risk' : 'muted'}>
                  {draft.status === 'approved'
                    ? 'Approved'
                    : draft.status === 'rejected'
                      ? 'Rejected'
                      : 'Awaiting review'}
                </Badge>
                <Badge variant="outline">Version {draft.version}</Badge>
                <Badge variant={overall === 'fail' ? 'risk' : overall === 'warning' ? 'warning' : 'success'}>
                  {draft.checks.filter((c) => c.status === 'pass').length}/{draft.checks.length}{' '}
                  checks passed
                </Badge>
                <Badge variant="info">
                  {draft.engine === 'template' ? 'Template engine' : draft.engine}
                </Badge>
                {language?.rtl && <Badge variant="warning">Right-to-left script</Badge>}
                <span className="ml-auto text-[11px] text-muted-foreground">
                  {formatDateTime(draft.createdAt)}
                </span>
              </CardContent>
            </Card>

            {fallbackNote && (
              <Card className="border-brand-gold/40 bg-brand-gold/5">
                <CardContent className="flex items-start gap-2.5 p-3.5">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
                  <p className="text-xs leading-relaxed text-[#7A570F]">{fallbackNote}</p>
                </CardContent>
              </Card>
            )}

            <Tabs defaultValue="draft">
              <TabsList>
                <TabsTrigger value="draft">Draft</TabsTrigger>
                <TabsTrigger value="evidence">
                  Evidence
                  {draft.unsupportedClaims.length > 0 && (
                    <span className="ml-1 rounded bg-brand-risk px-1 text-[10px] font-semibold text-white">
                      {draft.unsupportedClaims.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="checks">Checks</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>

              {/* Draft */}
              <TabsContent value="draft">
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle>Generated draft</CardTitle>
                      {!editing && draft.status === 'draft' && (
                        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                          <PenLine aria-hidden="true" />
                          Edit
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {editing ? (
                      <div className="space-y-3">
                        {draft.subject !== null && (
                          <div className="space-y-1.5">
                            <Label htmlFor="edit-subject">Subject line</Label>
                            <Input
                              id="edit-subject"
                              value={editSubject}
                              onChange={(event) => setEditSubject(event.target.value)}
                            />
                          </div>
                        )}
                        <div className="space-y-1.5">
                          <Label htmlFor="edit-body">Body copy</Label>
                          <Textarea
                            id="edit-body"
                            rows={12}
                            value={editBody}
                            onChange={(event) => setEditBody(event.target.value)}
                            dir={language?.rtl ? 'rtl' : 'ltr'}
                          />
                        </div>
                        <p className="rounded-md bg-brand-gold/10 p-2.5 text-xs leading-relaxed text-[#7A570F]">
                          Saving an edit creates a new version. The compliance checks shown were run
                          against the generated text — regenerate to re-validate your edits before
                          approving.
                        </p>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={applyEdit}>
                            Save as v{draft.version + 1}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditing(false);
                              setEditBody(draft.body);
                              setEditSubject(draft.subject ?? '');
                            }}
                          >
                            <Undo2 aria-hidden="true" />
                            Discard
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="rounded-lg border border-border bg-muted/30 p-4"
                        dir={language?.rtl ? 'rtl' : 'ltr'}
                      >
                        {draft.subject && (
                          <>
                            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                              Subject
                            </p>
                            <p className="mt-1 text-sm font-semibold text-brand-navy text-pretty">
                              {draft.subject}
                            </p>
                            <Separator className="my-3" />
                          </>
                        )}
                        <div className="space-y-3 text-sm leading-relaxed text-foreground/90">
                          {draft.body.split('\n\n').map((paragraph, index) => (
                            <p key={index} className="text-pretty">
                              {paragraph}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Review actions */}
                    {draft.status === 'draft' && !editing && (
                      <div className="space-y-2 rounded-lg border border-border p-3.5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Human review
                        </p>
                        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                          {approval?.reason}
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <Button
                            size="sm"
                            disabled={!approval?.allowed}
                            onClick={() => {
                              setReview({ decision: 'approve' });
                              setReviewError(null);
                            }}
                          >
                            <BadgeCheck aria-hidden="true" />
                            Approve
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              setReview({ decision: 'reject' });
                              setReviewError(null);
                            }}
                          >
                            <CircleX aria-hidden="true" />
                            Reject
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => generate()}>
                            <RefreshCw aria-hidden="true" />
                            Regenerate
                          </Button>
                        </div>
                      </div>
                    )}

                    {draft.status !== 'draft' && (
                      <div
                        className={cn(
                          'rounded-lg border p-3.5',
                          draft.status === 'approved'
                            ? 'border-brand-success/30 bg-brand-success/5'
                            : 'border-brand-risk/30 bg-brand-risk/5',
                        )}
                      >
                        <p
                          className={cn(
                            'flex items-center gap-2 text-sm font-semibold',
                            draft.status === 'approved' ? 'text-brand-success' : 'text-brand-risk',
                          )}
                        >
                          {draft.status === 'approved' ? (
                            <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <CircleX className="h-4 w-4" aria-hidden="true" />
                          )}
                          {draft.status === 'approved' ? 'Approved' : 'Rejected'} by {draft.reviewer}
                        </p>
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {draft.reviewedAt && formatDateTime(draft.reviewedAt)}
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-foreground/85 text-pretty">
                          {draft.reviewNote}
                        </p>
                        {draft.status === 'approved' && (
                          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                            <Send className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                            This platform has no publishing capability. Approved copy is handed to
                            the campaign system, where a separate scheduled release sends it.
                          </p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Evidence */}
              <TabsContent value="evidence">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle>Evidence for every claim</CardTitle>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      Each sentence is traced to the approved fact behind it. Sentences that make no
                      factual assertion — greetings, calls to action — need no evidence and are
                      marked accordingly.
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {draft.claimTrace.map((claim, index) => (
                      <div
                        key={index}
                        className={cn(
                          'rounded-lg border p-3',
                          claim.supported
                            ? 'border-border bg-card'
                            : 'border-brand-risk/30 bg-brand-risk/5',
                        )}
                      >
                        <p className="text-sm leading-relaxed text-foreground text-pretty">
                          {claim.sentence}
                        </p>
                        {claim.evidence ? (
                          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                            <Link2 className="mt-0.5 h-3 w-3 shrink-0 text-brand-teal" aria-hidden="true" />
                            <span>
                              <span className="font-medium text-brand-teal">Evidence: </span>
                              {claim.evidence}
                            </span>
                          </p>
                        ) : claim.supported ? (
                          <p className="mt-2 text-xs text-muted-foreground">
                            Brand voice — makes no verifiable claim, so no evidence is required.
                          </p>
                        ) : (
                          <p className="mt-2 flex items-start gap-1.5 text-xs font-medium leading-relaxed text-brand-risk">
                            <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                            Unsupported claim — no approved fact backs this statement. Remove it,
                            rewrite it, or attach evidence before approving.
                          </p>
                        )}
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Checks */}
              <TabsContent value="checks">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle>Compliance checks</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {draft.checks.map((check) => {
                      const Icon = CHECK_ICONS[check.status];
                      const style = CHECK_STYLES[check.status];
                      return (
                        <div key={check.id} className="rounded-lg border border-border p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="flex items-center gap-2 text-sm font-medium text-brand-navy">
                              <Icon className={cn('h-4 w-4 shrink-0', style.text)} aria-hidden="true" />
                              {check.label}
                            </p>
                            <Badge variant={style.badge}>{CHECK_LABELS[check.status]}</Badge>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground text-pretty">
                            {check.detail}
                          </p>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* History */}
              <TabsContent value="history">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle>Version history and audit trail</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {!hydrated ? (
                      <Skeleton className="h-32 w-full" />
                    ) : genaiAudit.length === 0 ? (
                      <p className="py-6 text-center text-sm text-muted-foreground">
                        No content activity recorded yet.
                      </p>
                    ) : (
                      <ol className="space-y-4 border-l border-border pl-5">
                        {genaiAudit.map((event) => (
                          <li key={event.id} className="relative">
                            <span
                              className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-teal ring-2 ring-card"
                              aria-hidden="true"
                            />
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <p className="text-sm font-semibold text-brand-navy">{event.action}</p>
                              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                <History className="h-3 w-3" aria-hidden="true" />
                                {formatDateTime(event.timestamp)}
                              </p>
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {event.entityLabel} · {event.actor}
                            </p>
                            <p className="mt-1 text-sm leading-relaxed text-foreground/85 text-pretty">
                              {event.justification}
                            </p>
                          </li>
                        ))}
                      </ol>
                    )}

                    {state.drafts.length > 0 && (
                      <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
                        {state.drafts.length} draft{state.drafts.length === 1 ? '' : 's'} stored in
                        this browser session.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      {/* Review dialog */}
      <Dialog open={review !== null} onOpenChange={(next) => !next && setReview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {review?.decision === 'approve' ? 'Approve this draft' : 'Reject this draft'}
            </DialogTitle>
            <DialogDescription>
              {review?.decision === 'approve'
                ? 'Approval is recorded against your name and written to the audit trail. Nothing is published — approved copy is handed to the campaign system for release.'
                : 'Rejection and your reasoning are written to the audit trail so the content team can see what needs to change.'}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-4">
            {review?.decision === 'approve' && approval && !approval.allowed && (
              <p className="rounded-md bg-brand-risk/5 p-2.5 text-xs leading-relaxed text-brand-risk">
                {approval.reason}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="review-note">
                Review note <span className="text-brand-risk">*</span>
              </Label>
              <Textarea
                id="review-note"
                rows={3}
                value={reviewNote}
                onChange={(event) => {
                  setReviewNote(event.target.value);
                  setReviewError(null);
                }}
                placeholder={
                  review?.decision === 'approve'
                    ? 'e.g. All claims trace to approved facts; tone matches the brief; localisation not required for English.'
                    : 'e.g. Second paragraph makes a durability claim with no supporting fact.'
                }
                aria-invalid={Boolean(reviewError)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-reviewer">Reviewer</Label>
              <Input
                id="review-reviewer"
                value={reviewer}
                onChange={(event) => setReviewer(event.target.value)}
              />
            </div>

            {reviewError && (
              <p role="alert" className="text-xs text-brand-risk">
                {reviewError}
              </p>
            )}
          </div>

          <DialogFooter className="mt-5">
            <Button variant="outline" onClick={() => setReview(null)}>
              Cancel
            </Button>
            <Button
              variant={review?.decision === 'approve' ? 'default' : 'destructive'}
              onClick={submitReview}
            >
              {review?.decision === 'approve' ? 'Approve draft' : 'Reject draft'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
