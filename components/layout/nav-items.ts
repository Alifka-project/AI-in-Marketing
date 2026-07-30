import {
  BookOpenCheck,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  PenLine,
  ShieldCheck,
  Users,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  /** Shown in the sidebar tooltip when collapsed, and on the breadcrumb page. */
  description: string;
  icon: LucideIcon;
  group: 'Decide' | 'Act' | 'Assure';
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: '/',
    label: 'Growth & Value Cockpit',
    description: 'Portfolio value, risk concentration and the management brief.',
    icon: LayoutDashboard,
    group: 'Decide',
  },
  {
    href: '/segments',
    label: 'Customer Segmentation',
    description: 'Five behavioural segments across Spain and the UAE.',
    icon: Users,
    group: 'Decide',
  },
  {
    href: '/retention',
    label: 'Retention Workbench',
    description: 'Value-ranked retention queue with governed next-best actions.',
    icon: UserCheck,
    group: 'Act',
  },
  {
    href: '/portfolio',
    label: 'Initiative Portfolio',
    description: 'Weighted prioritisation and the work-in-progress capacity gate.',
    icon: ListChecks,
    group: 'Act',
  },
  {
    href: '/genai',
    label: 'GenAI Content Studio',
    description: 'Grounded, guardrailed, human-approved marketing copy.',
    icon: PenLine,
    group: 'Act',
  },
  {
    href: '/experiments',
    label: 'Experiment Centre',
    description: 'Controlled tests, guardrails and scale/revise/stop decisions.',
    icon: FlaskConical,
    group: 'Assure',
  },
  {
    href: '/governance',
    label: 'Responsible AI & Risk',
    description: 'Risk register, controls and release gates.',
    icon: ShieldCheck,
    group: 'Assure',
  },
  {
    href: '/methodology',
    label: 'Methodology',
    description: 'Models, formulas, assumptions and limitations.',
    icon: BookOpenCheck,
    group: 'Assure',
  },
];

export const NAV_GROUPS: Array<NavItem['group']> = ['Decide', 'Act', 'Assure'];

export function navItemFor(pathname: string): NavItem | undefined {
  if (pathname === '/') return NAV_ITEMS[0];
  return NAV_ITEMS.find((item) => item.href !== '/' && pathname.startsWith(item.href));
}
