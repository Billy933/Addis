import {
  IconArrowDown,
  IconArrowUpRight,
  IconChartBar,
  IconFileInvoice,
  IconHeadset,
  IconPlugConnected,
  IconUsers,
} from '@tabler/icons-react';
import invoiceHero from '../../assets/addissystems/silver-laptop-e-invoice.png';
import { A } from '../../components/common';
import { HomeFaq } from '../knowledge/home-faq';
import { Plans } from './plans';
import { PartnerLogos } from './partner-logos';
import { ProductTour } from './product-tour';

const capabilities = [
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
  return (
    <>
      <section
        className="marketing-hero"
        data-enter
        aria-labelledby="marketing-title"
      >
        <img
          className="marketing-hero-art"
              src={invoiceHero}
              alt="Silver laptop displaying the invoicing dashboard with a floating e-invoice"
              fetchPriority="high"
              decoding="async"
              width={1942}
              height={809}
            />
        <div className="wrap marketing-hero-grid">
          <div className="marketing-hero-copy">
            <p className="marketing-hero-label">
              <span /> E-invoicing. Made for Ethiopia.
            </p>
            <h1 id="marketing-title">
              Your business.<br />
              <span>Your invoices.</span><br />
              All connected.
            </h1>
            <p className="marketing-hero-lead">
              Create e-invoices, track transactions and bring your team together
              in one workspace. Built for Ethiopian businesses, backed by a team
              in Addis Ababa.
            </p>
            <div className="marketing-actions">
              <A
                to="/contact?intent=demo"
                className="marketing-button marketing-button-primary"
              >
                Request a demo <IconArrowUpRight size={18} aria-hidden="true" />
              </A>
              <a
                href="#product"
                className="marketing-button marketing-button-light"
              >
                See the platform <IconArrowDown size={17} aria-hidden="true" />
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
              <p className="marketing-kicker">Built around your day</p>
              <h2 id="solutions-title">Your daily work, in one place.</h2>
            </div>
            <p>
              Keep the work that belongs together, together. Invoicing,
              reporting, integrations and administration in one connected
              platform.
            </p>
          </div>
          <div className="marketing-capability-grid">
            {capabilities.map(({ icon: Icon, title, text }, index) => (
              <article className="marketing-capability" key={title}>
                <div className="marketing-capability-icon">
                  <Icon size={25} stroke={1.5} aria-hidden="true" />
                  <span>0{index + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
          <div className="marketing-integration-line">
            <span>Part of your business toolkit</span>
            <a href="https://hexerp.et" target="_blank" rel="noreferrer">
              HexErp <IconArrowUpRight size={17} aria-hidden="true" />
            </a>
            <a href="https://shelf.et" target="_blank" rel="noreferrer">
              Shelf <IconArrowUpRight size={17} aria-hidden="true" />
            </a>
            <A to="/contact?plan=ENTERPRISE">
              ERP & API integrations{' '}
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
            <p className="marketing-kicker">Based in Addis Ababa</p>
            <h2 id="company-title">Local expertise for your business.</h2>
            <p>
              Addissystems brings practical business technology and local
              expertise together. From your first setup to your everyday
              questions, we help your team get comfortable with the tools.
            </p>
            <A to="/help" className="marketing-button marketing-button-primary">
              Visit the help center{' '}
              <IconArrowUpRight size={18} aria-hidden="true" />
            </A>
          </div>
          <div className="marketing-support-panel">
            <div className="marketing-support-icon">
              <IconHeadset size={34} stroke={1.4} aria-hidden="true" />
            </div>
            <h3>A little guidance goes a long way.</h3>
            <p>
              Read a guide, find a quick answer or send your question straight
              to our support team.
            </p>
            <A to="/knowledge?view=faq">
              Find an answer <IconArrowUpRight size={18} aria-hidden="true" />
            </A>
            <A to="/tickets/new">
              Submit a support request{' '}
              <IconArrowUpRight size={18} aria-hidden="true" />
            </A>
            <a href="tel:8731">
              Call 8731 <IconArrowUpRight size={18} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>
      <HomeFaq className="wrap marketing-faq" />
      <section className="marketing-close" aria-labelledby="close-title">
        <div className="wrap">
          <p className="marketing-kicker">Your next step</p>
          <h2 id="close-title">Let’s talk about your invoicing.</h2>
          <p>
            Tell us how your business works. We’ll show you where Addissystems
            fits.
          </p>
          <A
            to="/contact?intent=demo"
            className="marketing-button marketing-button-primary"
          >
            Request a demo <IconArrowUpRight size={18} aria-hidden="true" />
          </A>
        </div>
      </section>
    </>
  );
}
