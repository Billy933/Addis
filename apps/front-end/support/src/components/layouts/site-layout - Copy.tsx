import { Button } from '@mesob/ui/components';
import { IconArrowUpRight, IconMenu2, IconX } from '@tabler/icons-react';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { ClientAssistant } from '../../features/assistant/client-assistant';
import { Brand } from '../brand';
import { A } from '../common';
import { ThemeToggle } from '../theme-toggle';
import '../../features/marketing/marketing.css';

const navigation = [
  ['/#product', 'Product'],
  ['/#solutions', 'Solutions'],
  ['/#plans', 'Plans'],
  ['/#company', 'About'],
  ['/help', 'Help center'],
] as const;

export function SiteLayout() {
  const route = useRouterState({ select: (state) => state.location });
  const path = route.pathname;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const support =
    path === '/help' ||
    path.startsWith('/knowledge') ||
    path.startsWith('/articles') ||
    path.startsWith('/tickets');
  // biome-ignore lint/correctness/useExhaustiveDependencies: Close the mobile menu after pathname navigation.
  useEffect(() => {
    setMenuOpen(false);
  }, [path]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [menuOpen]);
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="unified-header">
        <div className="wrap unified-header-inner">
          <Brand />
          <nav aria-label="Main navigation" className="unified-desktop-nav">
            {navigation.map(([to, label]) => (
              <A
                key={to}
                to={to}
                className={to === '/help' && support ? 'current' : ''}
              >
                {label}
              </A>
            ))}
          </nav>
          <div className="unified-header-actions">
            <ThemeToggle />
            <A
              to="/contact?intent=demo"
              className="marketing-button marketing-button-primary unified-header-cta"
            >
              Request a demo <IconArrowUpRight size={16} aria-hidden="true" />
            </A>
            <Button
              ref={menuButton}
              type="button"
              variant="ghost"
              className="unified-menu-toggle"
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <IconX size={23} aria-hidden="true" />
              ) : (
                <IconMenu2 size={23} aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
        <nav
          id="mobile-navigation"
          className="unified-mobile-nav"
          aria-label="Mobile navigation"
          hidden={!menuOpen}
        >
          {navigation.map(([to, label]) => (
            <A key={to} to={to} onClick={() => setMenuOpen(false)}>
              {label}
              <IconArrowUpRight size={17} aria-hidden="true" />
            </A>
          ))}
          <A
            to="/contact?intent=demo"
            className="marketing-button marketing-button-primary"
            onClick={() => setMenuOpen(false)}
          >
            Request a demo <IconArrowUpRight size={17} aria-hidden="true" />
          </A>
        </nav>
      </header>
      {support && (
        <nav
          className="unified-support-nav"
          aria-label="Help center navigation"
        >
          <div className="wrap">
            <A to="/help">Help center</A>
            <A to="/knowledge?view=faq">FAQ</A>
            <A to="/tickets/new">Submit a request</A>
          </div>
        </nav>
      )}
      <main
        id="main"
        className={
          path === '/' ? 'marketing-page' : support ? 'support-page' : undefined
        }
        key={`${path}${route.searchStr}`}
      >
        <Outlet />
      </main>
      <footer className="unified-footer">
        <div className="wrap">
          <div className="unified-footer-intro">
            <div>
              <p className="unified-footer-eyebrow">A LOCAL TEAM. A CONNECTED BUSINESS.</p>
              <h2>Better invoicing.<br /><span>Closer connections.</span></h2>
            </div>
            <A to="/contact?intent=demo" className="marketing-button unified-footer-cta">
              Let’s talk business <IconArrowUpRight size={20} aria-hidden="true" />
            </A>
          </div>
          <div className="unified-footer-grid">
            <div className="unified-footer-brand">
              <Brand />
              <p>
                Connected business tools.
                <br />
                Local expertise, every step of the way.
              </p>
            </div>
            <div>
              <h3>Platform</h3>
              <A to="/#product">E-invoicing</A>
              <A to="/#solutions">Solutions</A>
              <A to="/#plans">Plans & pricing</A>
              <A to="/contact?intent=demo">Request a demo</A>
            </div>
            <div>
              <h3>Here to help</h3>
              <A to="/help">Help center</A>
              <A to="/knowledge?view=faq">FAQ</A>
              <A to="/tickets/new">Submit a request</A>
            </div>
            <div>
              <h3>Let’s talk</h3>
              <a href="mailto:sales@addissystems.et">sales@addissystems.et</a>
              <a href="mailto:support@addissystems.et">
                support@addissystems.et
              </a>
              <a href="tel:8731">8731</a>
              <a href="tel:+251970555354">0970555354</a>
              <address>
                Siti Mall, 5th Floor, Megenagna
                <br />
                Addis Ababa, Ethiopia
              </address>
            </div>
          </div>
          <div className="unified-footer-bottom">
            <span>© {new Date().getFullYear()} Addissystems.</span>
            <span>Built for business in Ethiopia.</span>
          </div>
        </div>
      </footer>
      {!['/tickets/new', '/contact', '/'].includes(path) && <ClientAssistant />}
    </>
  );
}
