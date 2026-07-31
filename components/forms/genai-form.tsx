'use client';

import { useFormContext } from 'react-hook-form';
import { Plus, X } from 'lucide-react';
import { toast } from 'sonner';

import type { GenAiRequestInput } from '@/lib/validation/schemas';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { InfoTip } from '@/components/shared/info-tip';
import {
  ALL_APPROVED_FACTS,
  APPROVED_PRODUCT_FACTS,
  APPROVED_SUSTAINABILITY_FACTS,
  CHANNELS,
  LANGUAGES,
  OBJECTIVES,
  PRODUCT_CATEGORIES,
  TONE_PRESETS,
} from '@/data/approved-facts';
import { SEGMENTS } from '@/data/segments';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs text-brand-risk">
      {message}
    </p>
  );
}

/**
 * Content brief form.
 *
 * The fact pickers are the important part: copy cannot be generated without at
 * least one approved fact attached, and each option shows its source and
 * verification date so the campaign owner picks evidence, not vibes.
 */
export function GenAiBriefForm({
  prohibited,
  onProhibitedChange,
}: {
  prohibited: string[];
  onProhibitedChange: (next: string[]) => void;
}) {
  const form = useFormContext<GenAiRequestInput>();
  const { errors } = form.formState;

  const country = form.watch('country');
  const factIds = form.watch('approvedFactIds') ?? [];
  const sustainabilityIds = form.watch('sustainabilityFactIds') ?? [];

  const availableFacts = APPROVED_PRODUCT_FACTS.filter((fact) => fact.markets.includes(country));
  const availableSustainability = APPROVED_SUSTAINABILITY_FACTS.filter((fact) =>
    fact.markets.includes(country),
  );

  const toggleFact = (field: 'approvedFactIds' | 'sustainabilityFactIds', id: string) => {
    const current = form.getValues(field) ?? [];
    const next = current.includes(id)
      ? current.filter((item) => item !== id)
      : [...current, id];
    form.setValue(field, next, { shouldValidate: true });
  };

  const addProhibited = () => onProhibitedChange([...prohibited, '']);
  const updateProhibited = (index: number, value: string) => {
    const next = [...prohibited];
    next[index] = value;
    onProhibitedChange(next);
  };
  const removeProhibited = (index: number) =>
    onProhibitedChange(prohibited.filter((_, i) => i !== index));

  return (
    <div className="space-y-5">
      {/* Targeting */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Audience and objective
        </legend>

        {/* Single column: this form now sits in a narrow side panel, where a
            two-column grid wrapped labels and squeezed the selects. */}
        <div className="grid gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="genai-country">Market</Label>
            <Select
              value={country}
              onValueChange={(value) => {
                const nextCountry = value as GenAiRequestInput['country'];
                form.setValue('country', nextCountry, { shouldValidate: true });

                // Facts are market-scoped. Previously a market change cleared
                // the whole selection, which silently emptied the brief and
                // made the next Generate click fail for no visible reason.
                // Keep everything still approved for the new market, drop only
                // what is not, and say what was dropped.
                const keep = (ids: string[]) =>
                  ids.filter((id) => {
                    const fact = ALL_APPROVED_FACTS.find((item) => item.id === id);
                    return fact?.markets.includes(nextCountry);
                  });

                const currentFacts = form.getValues('approvedFactIds') ?? [];
                const currentSustainability = form.getValues('sustainabilityFactIds') ?? [];
                const keptFacts = keep(currentFacts);
                const keptSustainability = keep(currentSustainability);

                form.setValue('approvedFactIds', keptFacts, { shouldValidate: true });
                form.setValue('sustainabilityFactIds', keptSustainability, {
                  shouldValidate: true,
                });

                const dropped =
                  currentFacts.length -
                  keptFacts.length +
                  (currentSustainability.length - keptSustainability.length);

                if (dropped > 0) {
                  toast.info(
                    `${dropped} claim${dropped === 1 ? '' : 's'} removed from the brief`,
                    {
                      description: `Not approved for ${nextCountry === 'ES' ? 'Spain' : 'the UAE'}. A claim verified for one market is not automatically usable in another.`,
                    },
                  );
                }
              }}
            >
              <SelectTrigger id="genai-country">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ES">🇪🇸 Spain — established market</SelectItem>
                <SelectItem value="AE">🇦🇪 UAE — growth market</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="genai-language">Language</Label>
            <Select
              value={form.watch('language')}
              onValueChange={(value) =>
                form.setValue('language', value as GenAiRequestInput['language'], {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="genai-language">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((language) => (
                  <SelectItem key={language.id} value={language.id}>
                    {language.label} · {language.nativeLabel}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="genai-segment" className="flex items-center gap-1.5">
              Customer segment
              <InfoTip
                label="segment in content"
                content="The segment shapes tone and framing only. Internal segment names never appear in customer-facing copy — a guardrail checks for it."
              />
            </Label>
            <Select
              value={form.watch('segmentId')}
              onValueChange={(value) =>
                form.setValue('segmentId', value as GenAiRequestInput['segmentId'], {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="genai-segment">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SEGMENTS.map((segment) => (
                  <SelectItem key={segment.id} value={segment.id}>
                    {segment.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="genai-objective">Campaign objective</Label>
            <Select
              value={form.watch('objective')}
              onValueChange={(value) =>
                form.setValue('objective', value as GenAiRequestInput['objective'], {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="genai-objective">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OBJECTIVES.map((objective) => (
                  <SelectItem key={objective.id} value={objective.id}>
                    {objective.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] leading-snug text-muted-foreground">
              {OBJECTIVES.find((o) => o.id === form.watch('objective'))?.description}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="genai-channel">Channel</Label>
            <Select
              value={form.watch('channel')}
              onValueChange={(value) =>
                form.setValue('channel', value as GenAiRequestInput['channel'], {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="genai-channel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CHANNELS.map((channel) => (
                  <SelectItem key={channel.id} value={channel.id}>
                    {channel.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] leading-snug text-muted-foreground">
              {CHANNELS.find((c) => c.id === form.watch('channel'))?.description}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="genai-category">Product category</Label>
            <Select
              value={form.watch('productCategory')}
              onValueChange={(value) =>
                form.setValue('productCategory', value as GenAiRequestInput['productCategory'], {
                  shouldValidate: true,
                })
              }
            >
              <SelectTrigger id="genai-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRODUCT_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </fieldset>

      {/* Approved facts */}
      <fieldset className="space-y-2">
        <legend className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Approved product facts
          <InfoTip
            label="approved facts"
            content="The only factual claims the engine may make. Each carries a named source and a verification date, so every sentence in the draft can be traced back and challenged."
          />
        </legend>

        <div className="space-y-1.5">
          {availableFacts.map((fact) => {
            const checked = factIds.includes(fact.id);
            return (
              <label
                key={fact.id}
                className={cn(
                  'flex cursor-pointer gap-2.5 rounded-lg border p-2.5 transition-colors',
                  checked ? 'border-brand-teal/40 bg-brand-teal/5' : 'border-border hover:bg-muted/50',
                )}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => toggleFact('approvedFactIds', fact.id)}
                  className="mt-0.5"
                  aria-label={fact.claim}
                />
                <span className="min-w-0">
                  <span className="block text-xs leading-relaxed text-foreground text-pretty">
                    {fact.claim}
                  </span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">
                    {fact.category} · {fact.source} · verified {formatDate(fact.verifiedOn)}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        <FieldError message={errors.approvedFactIds?.message} />
      </fieldset>

      {/* Sustainability facts */}
      <fieldset className="space-y-2">
        <legend className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Approved sustainability claims
          <InfoTip
            label="sustainability claims"
            content="Held separately because environmental claims carry a higher evidentiary burden. Without one of these attached, any green language in the draft is flagged as greenwashing."
          />
        </legend>

        {availableSustainability.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
            No sustainability claims are approved for this market yet. Any environmental language in
            the draft will be flagged.
          </p>
        ) : (
          <div className="space-y-1.5">
            {availableSustainability.map((fact) => {
              const checked = sustainabilityIds.includes(fact.id);
              return (
                <label
                  key={fact.id}
                  className={cn(
                    'flex cursor-pointer gap-2.5 rounded-lg border p-2.5 transition-colors',
                    checked
                      ? 'border-brand-success/40 bg-brand-success/5'
                      : 'border-border hover:bg-muted/50',
                  )}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => toggleFact('sustainabilityFactIds', fact.id)}
                    className="mt-0.5"
                    aria-label={fact.claim}
                  />
                  <span className="min-w-0">
                    <span className="block text-xs leading-relaxed text-foreground text-pretty">
                      {fact.claim}
                    </span>
                    <span className="mt-1 block text-[10px] text-muted-foreground">
                      {fact.category} · {fact.source} · verified {formatDate(fact.verifiedOn)}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      {/* Tone, CTA, prohibitions */}
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Voice and constraints
        </legend>

        <div className="space-y-1.5">
          <Label htmlFor="genai-tone">Tone of voice</Label>
          <Select
            value={form.watch('toneOfVoice')}
            onValueChange={(value) => form.setValue('toneOfVoice', value, { shouldValidate: true })}
          >
            <SelectTrigger id="genai-tone">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TONE_PRESETS.map((tone) => (
                <SelectItem key={tone} value={tone}>
                  {tone}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={errors.toneOfVoice?.message} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="genai-cta">Call to action</Label>
          <Input
            id="genai-cta"
            placeholder="e.g. Explore the collection whenever it suits you."
            aria-invalid={Boolean(errors.callToAction)}
            {...form.register('callToAction')}
          />
          <FieldError message={errors.callToAction?.message} />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label className="flex items-center gap-1.5">
              Prohibited claims
              <InfoTip
                label="prohibited claims"
                content="Campaign-specific phrases that must not appear, on top of the nine built-in prohibited categories. Use this for legal instructions specific to a campaign or season."
              />
            </Label>
            <Button type="button" variant="ghost" size="sm" onClick={addProhibited}>
              <Plus aria-hidden="true" />
              Add
            </Button>
          </div>

          <div className="space-y-1.5">
            {prohibited.map((claim, index) => (
              <div key={index} className="flex items-center gap-1.5">
                <Input
                  value={claim}
                  onChange={(event) => updateProhibited(index, event.target.value)}
                  placeholder="Phrase that must not appear"
                  aria-label={`Prohibited claim ${index + 1}`}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => removeProhibited(index)}
                  aria-label={`Remove prohibited claim ${index + 1}`}
                >
                  <X aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1 pt-1">
            <span className="text-[10px] text-muted-foreground">Always enforced:</span>
            {[
              'Prices',
              'Stock claims',
              'Unbacked green claims',
              'False scarcity',
              'Sensitive traits',
              'Manipulation',
              'Unverified specs',
              'Auto-publishing',
              'Individual pricing',
            ].map((item) => (
              <Badge key={item} variant="muted" className="text-[10px]">
                {item}
              </Badge>
            ))}
          </div>
        </div>
      </fieldset>
    </div>
  );
}
