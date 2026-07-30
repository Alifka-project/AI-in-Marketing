import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-brand-navy text-white',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        outline: 'border-border bg-card text-foreground',
        muted: 'border-transparent bg-muted text-muted-foreground',
        success: 'border-brand-success/25 bg-brand-success/10 text-brand-success',
        warning: 'border-brand-gold/40 bg-brand-gold/15 text-[#8A6412]',
        risk: 'border-brand-risk/25 bg-brand-risk/10 text-brand-risk',
        info: 'border-brand-blue/25 bg-brand-blue/10 text-brand-darkblue',
        teal: 'border-brand-teal/25 bg-brand-teal/10 text-brand-teal',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
