import { Ban, Shield, Sprout, TrendingUp, LifeBuoy } from 'lucide-react';

import type { StrategicPosture } from '@/types';
import { Badge } from '@/components/ui/badge';

const POSTURE_CONFIG: Record<
  StrategicPosture,
  { variant: 'success' | 'info' | 'risk' | 'teal' | 'warning'; icon: typeof Shield }
> = {
  Protect: { variant: 'success', icon: Shield },
  Grow: { variant: 'info', icon: TrendingUp },
  Rescue: { variant: 'risk', icon: LifeBuoy },
  Nurture: { variant: 'teal', icon: Sprout },
  Limit: { variant: 'warning', icon: Ban },
};

/** The Protect / Grow / Rescue / Nurture / Limit label carried by each segment. */
export function PostureBadge({
  posture,
  className,
}: {
  posture: StrategicPosture;
  className?: string;
}) {
  const config = POSTURE_CONFIG[posture];
  const Icon = config.icon;
  return (
    <Badge variant={config.variant} className={className}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {posture}
    </Badge>
  );
}
