import { useCms, CmsHeading, useCmsData } from '../cms/website-content';
import {
  IconArrowDown,
  IconArrowUpRight,
  IconChartBar,
  IconFileInvoice,
  IconHeadset,
  IconPlugConnected,
  IconUsers,
} from '@tabler/icons-react';
import invoiceHero from '../../assets/addissystems/silver-laptop-e-invoice.jpg';
import { A } from '../../components/common';
import { HomeFaq } from '../knowledge/home-faq';
import { Plans } from './plans';
import { PartnerLogos } from './partner-logos';
import { ProductTour } from './product-tour';

export const capabilities = [
  {
    icon: IconFileInvoice,
    title: 'Create and track invoices',
    text: 'Follow each invoice from creation to validation, with customer history in view.',
  },
  {
    icon: IconChartBar,
    title: 'Understand your transactions',
    text: 'Review activity, see trends and export reports for your finance team.',
  },
  {
    icon: IconPlugConnected,
    title: 'Connect your existing systems',
    text: 'Bring ERP, POS and accounting workflows together through integration options.',
  },
  {
    icon: IconUsers,
    title: 'Manage your business access',
    text: 'Organize authorized users and locations around the way your team works.',
  },
];

export function MarketingHome() {
  const cms = useCms();
  const cmsCapabilities = useCmsData('capabilities', capabilities);
  return (
    <>
      <section
        className="marketing-hero"
        data-enter
        aria-labelledby="marketing-title"
      >
        <img
          className="marketing-hero-art"
          src={cms('marketing-page.001.src', invoiceHero)}
          alt={cms(
            'marketing-page.002.alt',
            'Silver laptop displaying the invoicing dashboard with a floating e-invoice',
          )}
          fetchPriority="high"
          decoding="async"
          width={1942}
          height={809}
        />
        <div className="wrap marketing-hero-grid">
          <div className="marketing-hero-copy">
            <p className="marketing-hero-label">
              <span />
              {cms(
                'marketing-page.003.text',
                'E-invoicing. Made for Ethiopia.',
              )}
            </p>
            <CmsHeading
              cmsKey="marketing-page.004.heading"
              as="h1"
              id="marketing-title"
            >
              {cms('marketing-page.005.text', 'Your business.')}
              <br />
              <span>{cms('marketing-page.006.text', 'Your invoices.')}</span>
              <br />
              {cms('marketing-page.007.text', 'All connected.')}
            </CmsHeading>
            <p className="marketing-hero-lead">
              {cms(
                'marketing-page.008.text',
                'Create e-invoices, track transactions and bring your team together in one workspace. Built for Ethiopian businesses, backed by a team in Addis Ababa.',
              )}
            </p>
            <div className="marketing-actions">
              <A
                to={cms('marketing-page.009.to', '/contact?intent=demo')}
                className="marketing-button marketing-button-primary"
              >
                {cms('marketing-page.010.text', 'Request a demo ')}
                <IconArrowUpRight size={18} aria-hidden="true" />
              </A>
              <a
                href={cms('marketing-page.011.href', '#product')}
                className="marketing-button marketing-button-light"
              >
                {cms('marketing-page.012.text', 'See the platform ')}
                <IconArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
      <PartnerLogos />
      <ProductTour />
      <section
        className="marketing-section marketing-solutions"
        id="solutions"
        aria-labelledby="solutions-title"
      >
        <div className="wrap">
          <div className="marketing-heading marketing-heading-split">
            <div>
              <p className="marketing-kicker">
                {cms('marketing-page.013.text', 'Built around your day')}
              </p>
              <CmsHeading
                cmsKey="marketing-page.014.heading"
                as="h2"
                id="solutions-title"
              >
                {cms(
                  'marketing-page.015.text',
                  'Your daily work, in one place.',
                )}
              </CmsHeading>
            </div>
            <p>
              {cms(
                'marketing-page.016.text',
                'Keep the work that belongs together, together. Invoicing, reporting, integrations and administration in one connected platform.',
              )}
            </p>
          </div>
          <div className="marketing-capability-grid">
            {cmsCapabilities.map(({ icon: Icon, title, text }, index) => (
              <article className="marketing-capability" key={title}>
                <div className="marketing-capability-icon">
                  <Icon size={25} stroke={1.5} aria-hidden="true" />
                  <span>
                    {cms('marketing-page.017.text', '0')}
                    {index + 1}
                  </span>
                </div>
                <CmsHeading cmsKey="marketing-page.018.heading" as="h3">
                  {title}
                </CmsHeading>
                <p>{text}</p>
              </article>
            ))}
          </div>
          <div className="marketing-integration-line">
            <span>
              {cms('marketing-page.019.text', 'Part of your business toolkit')}
            </span>
            <a
              href={cms('marketing-page.020.href', 'https://hexerp.et')}
              target="_blank"
              rel="noreferrer"
            >
              {cms('marketing-page.021.text', 'HexErp ')}
              <IconArrowUpRight size={17} aria-hidden="true" />
            </a>
            <a
              href={cms('marketing-page.022.href', 'https://shelf.et')}
              target="_blank"
              rel="noreferrer"
            >
              {cms('marketing-page.023.text', 'Shelf ')}
              <IconArrowUpRight size={17} aria-hidden="true" />
            </a>
            <A to={cms('marketing-page.024.to', '/contact?plan=ENTERPRISE')}>
              {cms('marketing-page.025.text', 'ERP & API integrations')}{' '}
              <IconArrowUpRight size={17} aria-hidden="true" />
            </A>
          </div>
        </div>
      </section>
      <Plans />
      <section
        className="marketing-section marketing-about"
        id="company"
        aria-labelledby="company-title"
      >
        <div className="wrap marketing-about-grid">
          <div>
            <p className="marketing-kicker">
              {cms('marketing-page.026.text', 'Based in Addis Ababa')}
            </p>
            <CmsHeading
              cmsKey="marketing-page.027.heading"
              as="h2"
              id="company-title"
            >
              {cms(
                'marketing-page.028.text',
                'Local expertise for your business.',
              )}
            </CmsHeading>
            <p>
              {cms(
                'marketing-page.029.text',
                'Addissystems brings practical business technology and local expertise together. From your first setup to your everyday questions, we help your team get comfortable with the tools.',
              )}
            </p>
            <p>
              {cms(
                'marketing-page.030.text',
                'We support e-invoicing for businesses in Addis Ababa, Dire Dawa, Adama, Hawassa, Bahir Dar, Mekelle, Jimma, Gondar, Jigjiga in the Somali Region, Asosa and other cities across Ethiopia.',
              )}
            </p>
            <A
              to={cms('marketing-page.031.to', '/help')}
              className="marketing-button marketing-button-primary"
            >
              {cms('marketing-page.032.text', 'Visit the help center')}{' '}
              <IconArrowUpRight size={18} aria-hidden="true" />
            </A>
          </div>
          <div className="marketing-support-panel">
            <div className="marketing-support-icon">
              <IconHeadset size={34} stroke={1.4} aria-hidden="true" />
            </div>
            <CmsHeading cmsKey="marketing-page.033.heading" as="h3">
              {cms(
                'marketing-page.034.text',
                'A little guidance goes a long way.',
              )}
            </CmsHeading>
            <p>
              {cms(
                'marketing-page.035.text',
                'Read a guide, find a quick answer or send your question straight to our support team.',
              )}
            </p>
            <A to={cms('marketing-page.036.to', '/knowledge?view=faq')}>
              {cms('marketing-page.037.text', 'Find an answer ')}
              <IconArrowUpRight size={18} aria-hidden="true" />
            </A>
            <A to={cms('marketing-page.038.to', '/tickets/new')}>
              {cms('marketing-page.039.text', 'Submit a support request')}{' '}
              <IconArrowUpRight size={18} aria-hidden="true" />
            </A>
            <a href={cms('marketing-page.040.href', 'tel:8731')}>
              {cms('marketing-page.041.text', 'Call 8731 ')}
              <IconArrowUpRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
      <HomeFaq className="wrap marketing-faq" />
      <section className="marketing-close" aria-labelledby="close-title">
        <div className="wrap">
          <p className="marketing-kicker">
            {cms('marketing-page.042.text', 'Your next step')}
          </p>
          <CmsHeading
            cmsKey="marketing-page.043.heading"
            as="h2"
            id="close-title"
          >
            {cms('marketing-page.044.text', 'Let’s talk about your invoicing.')}
          </CmsHeading>
          <p>
            {cms(
              'marketing-page.045.text',
              'Tell us how your business works. We’ll show you where Addissystems fits.',
            )}
          </p>
          <A
            to={cms('marketing-page.046.to', '/contact?intent=demo')}
            className="marketing-button marketing-button-primary"
          >
            {cms('marketing-page.047.text', 'Request a demo ')}
            <IconArrowUpRight size={18} aria-hidden="true" />
          </A>
        </div>
      </section>
    </>
  );
}
