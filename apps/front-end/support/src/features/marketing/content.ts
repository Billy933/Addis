export const comparison = [
  ['Invoice management', 'Included', 'Included', 'Included', 'Included'],
  ['Business locations', '1', 'Up to 3', 'Up to 3', 'Custom'],
  ['Enhanced analytics', '—', 'Basic', 'Included', 'Included'],
  ['ERP / API integration', '—', '—', '—', 'Included'],
  ['Custom workflows & sync', '—', '—', '—', 'Included'],
];
export const plans = [
  {
    name: 'STARTER',
    label: 'Starter',
    audience: 'Small businesses & retail',
    description: 'The essentials for your first digital invoicing workspace.',
    features: [
      '1 business & location',
      'Up to 2 authorized users',
      'Assisted initial onboarding',
    ],
  },
  {
    name: 'BUSINESS',
    label: 'Business',
    audience: 'Growing teams & SMEs',
    description: 'An everyday toolkit for growing, transaction-led businesses.',
    features: [
      'All Starter capabilities',
      'Up to 3 business locations',
      'Transaction management',
      'Priority remote support',
    ],
  },
  {
    name: 'PROFESSIONAL',
    label: 'Professional',
    audience: 'Scaling operations',
    description:
      'More visibility and dedicated expertise for your finance team.',
    features: [
      'All Business capabilities',
      'Up to 5 authorized users',
      'Enhanced invoicing analytics',
      'Dedicated account manager',
    ],
  },
  {
    name: 'ENTERPRISE',
    label: 'Enterprise',
    audience: 'Corporates & ERP',
    description: 'Integration and governance for more complex operations.',
    features: [
      'Custom user & branch limits',
      'Up to 15 authorized users',
      'Direct ERP / API integration',
      'Custom workflows & POS sync',
      'Priority technical escalation',
    ],
  },
] as const;
