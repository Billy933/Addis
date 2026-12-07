import { useCms, CmsHeading, useCmsData } from '../cms/website-content';
import { IconArrowUpRight, IconCheck, IconPlus } from '@tabler/icons-react';
import { A } from '../../components/common';
import {
  plans as defaultPlans,
  comparison as defaultComparison,
} from './content';

export function Plans() {
  const cms = useCms();
  const plans = useCmsData('plan-data', defaultPlans);
  const comparison = useCmsData('comparison', defaultComparison);
  return (
    <section
      className="marketing-section marketing-plans"
      id="plans"
      aria-labelledby="plans-title"
    >
      <div className="wrap">
        <div className="marketing-heading">
          <p className="marketing-kicker">
            {cms('plans.001.text', 'Room for your next chapter')}
          </p>
          <CmsHeading cmsKey="plans.002.heading" as="h2" id="plans-title">
            {cms('plans.003.text', 'A plan that fits your business.')}
          </CmsHeading>
          <p>
            {cms(
              'plans.004.text',
              'Start with what you need. Talk to our team about users, branches and integrations for a tailored quote.',
            )}
          </p>
        </div>
        <div className="marketing-plan-grid">
          {plans.map((plan) => (
            <article
              className={`marketing-plan ${plan.name === 'BUSINESS' ? 'marketing-plan-featured' : ''}`}
              key={plan.name}
            >
              <div className="marketing-plan-top">
                <span>{plan.audience}</span>
                <CmsHeading cmsKey="plans.005.heading" as="h3">
                  {plan.label}
                </CmsHeading>
                <p>{plan.description}</p>
              </div>
              <p className="marketing-plan-price">
                {cms('plans.006.text', 'Pricing on request')}{' '}
                <span>
                  {cms('plans.007.text', 'Pricing tailored to your operation')}
                </span>
              </p>
              <A
                to={`/contact?plan=${plan.name}`}
                className="marketing-button marketing-button-outline"
              >
                {cms('plans.008.text', 'Get a quote ')}
                <IconArrowUpRight size={17} aria-hidden="true" />
              </A>
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <IconCheck size={17} aria-hidden="true" />
                    {feature}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <details className="marketing-comparison">
          <summary>
            {cms('plans.009.text', 'Compare plan features ')}
            <IconPlus size={20} aria-hidden="true" />
          </summary>
          <section
            className="marketing-comparison-scroll"
            aria-label="Plan comparison table"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users must be able to scroll the comparison table.
            tabIndex={0}
          >
            <table>
              <caption className="sr-only">
                {cms('plans.010.text', 'Addissystems plan capabilities')}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{cms('plans.011.text', 'Capability')}</th>
                  {plans.map((plan) => (
                    <th scope="col" key={plan.name}>
                      {plan.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map(([label, ...values]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {values.map((value, index) => (
                      <td key={plans[index].name}>{value}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </details>
        <p className="marketing-plan-note">
          {cms('plans.012.text', 'Need help choosing?')}{' '}
          <A to={cms('plans.013.to', '/contact')}>
            {cms('plans.014.text', 'Contact our team ')}
            <IconArrowUpRight size={15} aria-hidden="true" />
          </A>
        </p>
      </div>
    </section>
  );
}
