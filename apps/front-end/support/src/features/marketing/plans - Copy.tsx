import { IconArrowUpRight, IconCheck, IconPlus } from '@tabler/icons-react';
import { A } from '../../components/common';
import { plans } from './content';

export function Plans() {
  return (
    <section
      className="marketing-section marketing-plans"
      id="plans"
      aria-labelledby="plans-title"
    >
      <div className="wrap">
        <div className="marketing-heading">
          <p className="marketing-kicker">Room for your next chapter</p>
          <h2 id="plans-title">A plan that fits your business.</h2>
          <p>
            Start with what you need. Talk to our team about users, branches and
            integrations for a tailored quote.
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
                <h3>{plan.label}</h3>
                <p>{plan.description}</p>
              </div>
              <p className="marketing-plan-price">
                Pricing on request{' '}
                <span>Pricing tailored to your operation</span>
              </p>
              <A
                to={`/contact?plan=${plan.name}`}
                className="marketing-button marketing-button-outline"
              >
                Get a quote <IconArrowUpRight size={17} aria-hidden="true" />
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
            Compare plan features <IconPlus size={20} aria-hidden="true" />
          </summary>
          <section
            className="marketing-comparison-scroll"
            aria-label="Plan comparison table"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users must be able to scroll the comparison table.
            tabIndex={0}
          >
            <table>
              <caption className="sr-only">
                Addissystems plan capabilities
              </caption>
              <thead>
                <tr>
                  <th scope="col">Capability</th>
                  {plans.map((plan) => (
                    <th scope="col" key={plan.name}>
                      {plan.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  [
                    'Invoice management',
                    'Included',
                    'Included',
                    'Included',
                    'Included',
                  ],
                  ['Business locations', '1', 'Up to 3', 'Up to 3', 'Custom'],
                  ['Enhanced analytics', '—', 'Basic', 'Included', 'Included'],
                  ['ERP / API integration', '—', '—', '—', 'Included'],
                  ['Custom workflows & sync', '—', '—', '—', 'Included'],
                ].map(([label, ...values]) => (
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
          Need help choosing?{' '}
          <A to="/contact">
            Contact our team <IconArrowUpRight size={15} aria-hidden="true" />
          </A>
        </p>
      </div>
    </section>
  );
}
