import {
  Activity,
  BarChart3,
  BriefcaseBusiness,
  Building2,
  CheckSquare,
  CircleHelp,
  ContactRound,
  LayoutDashboard,
  Megaphone,
  Store,
  UsersRound,
  Bell,
} from 'lucide-react';

export const navigationGroups = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { id: 'companies', label: 'Companies', path: '/companies', icon: Building2 },
      { id: 'contacts', label: 'Contacts', path: '/contacts', icon: ContactRound },
      { id: 'leads', label: 'Leads', path: '/leads', icon: UsersRound },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { id: 'intent', label: 'Buying intent', path: '/intent', icon: Activity },
      { id: 'demo-erp', label: 'Tracking demo', path: '/demo-erp', icon: Store },
      { id: 'campaigns', label: 'Campaigns', path: '/campaigns', icon: Megaphone },
      { id: 'analytics', label: 'Analytics', path: '/analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'tasks', label: 'Tasks', path: '/tasks', icon: CheckSquare },
      { id: 'notifications', label: 'Notifications', path: '/notifications', icon: Bell },
    ],
  },
];

export const modulePages = {
  companies: {
    title: 'Companies',
    eyebrow: 'Account intelligence',
    description: 'Bring target accounts, firmographics, and buying signals into one clear view.',
    icon: Building2,
  },
  contacts: {
    title: 'Contacts',
    eyebrow: 'People behind the account',
    description: 'Connect the people who influence a purchase to the companies they represent.',
    icon: ContactRound,
  },
  leads: {
    title: 'Leads',
    eyebrow: 'Revenue pipeline',
    description: 'Track qualification and follow-up across the documented lead stages.',
    icon: UsersRound,
  },
  intent: {
    title: 'Buying intent',
    eyebrow: 'Account signals',
    description: 'Review meaningful activity signals and understand which accounts are moving.',
    icon: Activity,
  },
  campaigns: {
    title: 'Campaigns',
    eyebrow: 'Audience activation',
    description: 'Plan account-based programs and measure the outcomes that matter.',
    icon: Megaphone,
  },
  analytics: {
    title: 'Analytics',
    eyebrow: 'Performance intelligence',
    description: 'Explore role-scoped company, lead, campaign, and activity performance.',
    icon: BarChart3,
  },
  tasks: {
    title: 'Tasks',
    eyebrow: 'Next best action',
    description: 'Assign follow-ups, track due dates, and connect actions to the accounts and leads they support.',
    icon: CheckSquare,
  },
  notifications: {
    title: 'Notifications',
    eyebrow: 'Signals that need attention',
    description: 'Review persisted lead and task assignment updates for your account.',
    icon: Bell,
  },
  profile: {
    title: 'Your profile',
    eyebrow: 'Workspace identity',
    description: 'Your authenticated profile is loaded from the existing MarketPulse API.',
    icon: BriefcaseBusiness,
  },
  notFound: {
    title: 'Page not found',
    eyebrow: 'Workspace',
    description: 'This route is not part of the current MarketPulse frontend foundation.',
    icon: CircleHelp,
  },
};
