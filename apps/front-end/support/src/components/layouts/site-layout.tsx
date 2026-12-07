import {
  useCms,
  CmsHeading,
  useCmsData,
} from '../../features/cms/website-content';
import { Button } from '@mesob/ui/components';
import { IconArrowUpRight, IconMenu2, IconX } from '@tabler/icons-react';
import { Outlet, useRouterState } from '@tanstack/react-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ClientAssistant } from '../../features/assistant/client-assistant';
import { Brand } from '../brand';
import { A } from '../common';
import { ThemeToggle } from '../theme-toggle';
import '../../features/marketing/marketing.css';

export const navigation = [
  ['/#product', 'Product'],
  ['/#solutions', 'Solutions'],
  ['/#plans', 'Plans'],
  ['/#company', 'About'],
  ['/help', 'Help center'],
  ['/blog', 'Blog'],
] as const;

export function SiteLayout({
  children,
  previewPath,
}: {
  children?: ReactNode;
  previewPath?: string;
} = {}) {
  const cms = useCms();
  const cmsNavigation = useCmsData('navigation', navigation);
  const route = useRouterState({ select: (state) => state.location });
  const path = previewPath || route.pathname;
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
      <a className="skip-link" href={cms('site-layout.001.href', '#main')}>
        {cms('site-layout.002.text', 'Skip to content')}
      </a>
      <header className="unified-header">
        <div className="wrap unified-header-inner">
          <Brand />
          <nav aria-label="Main navigation" className="unified-desktop-nav">
            {cmsNavigation.map(([to, label]) => (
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
              to={cms('site-layout.003.to', '/contact?intent=demo')}
              className="marketing-button marketing-button-primary unified-header-cta"
            >
              {cms('site-layout.004.text', 'Request a demo ')}
              <IconArrowUpRight size={16} aria-hidden="true" />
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
          {cmsNavigation.map(([to, label]) => (
            <A key={to} to={to} onClick={() => setMenuOpen(false)}>
              {label}
              <IconArrowUpRight size={17} aria-hidden="true" />
            </A>
          ))}
          <A
            to={cms('site-layout.005.to', '/contact?intent=demo')}
            className="marketing-button marketing-button-primary"
            onClick={() => setMenuOpen(false)}
          >
            {cms('site-layout.006.text', 'Request a demo ')}
            <IconArrowUpRight size={17} aria-hidden="true" />
          </A>
        </nav>
      </header>
      {support && (
        <nav
          className="unified-support-nav"
          aria-label="Help center navigation"
        >
          <div className="wrap">
            <A to={cms('site-layout.007.to', '/help')}>
              {cms('site-layout.008.text', 'Help center')}
            </A>
            <A to={cms('site-layout.009.to', '/knowledge?view=faq')}>
              {cms('site-layout.010.text', 'FAQ')}
            </A>
            <A to={cms('site-layout.011.to', '/tickets/new')}>
              {cms('site-layout.012.text', 'Submit a request')}
            </A>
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
        {children ?? <Outlet />}
      </main>
      <footer className="unified-footer">
        <div className="wrap">
          <div className="unified-footer-grid">
            <div className="unified-footer-brand">
              <Brand />
              <p>
                {cms('site-layout.013.text', 'Connected business tools.')}
                <br />
                {cms(
                  'site-layout.014.text',
                  'Local expertise, every step of the way.',
                )}
              </p>
            </div>
            <div>
              <CmsHeading cmsKey="site-layout.015.heading" as="h3">
                {cms('site-layout.016.text', 'Platform')}
              </CmsHeading>
              <A to={cms('site-layout.017.to', '/#product')}>
                {cms('site-layout.018.text', 'E-invoicing')}
              </A>
              <A to={cms('site-layout.019.to', '/#solutions')}>
                {cms('site-layout.020.text', 'Solutions')}
              </A>
              <A to={cms('site-layout.021.to', '/#plans')}>
                {cms('site-layout.022.text', 'Plans & pricing')}
              </A>
              <A to={cms('site-layout.023.to', '/contact?intent=demo')}>
                {cms('site-layout.024.text', 'Request a demo')}
              </A>
            </div>
            <div>
              <CmsHeading cmsKey="site-layout.025.heading" as="h3">
                {cms('site-layout.026.text', 'Here to help')}
              </CmsHeading>
              <A to={cms('site-layout.027.to', '/help')}>
                {cms('site-layout.028.text', 'Help center')}
              </A>
              <A to={cms('site-layout.029.to', '/knowledge?view=faq')}>
                {cms('site-layout.030.text', 'FAQ')}
              </A>
              <A to={cms('site-layout.031.to', '/tickets/new')}>
                {cms('site-layout.032.text', 'Submit a request')}
              </A>
            </div>
            <div>
              <CmsHeading cmsKey="site-layout.033.heading" as="h3">
                {cms('site-layout.034.text', 'Let’s talk')}
              </CmsHeading>
              <a
                href={cms(
                  'site-layout.035.href',
                  'mailto:sales@addissystems.et',
                )}
              >
                {cms('site-layout.036.text', 'sales@addissystems.et')}
              </a>
              <a
                href={cms(
                  'site-layout.037.href',
                  'mailto:support@addissystems.et',
                )}
              >
                {cms('site-layout.038.text', 'support@addissystems.et')}
              </a>
              <div className="unified-footer-phones">
                <a href={cms('site-layout.039.href', 'tel:8731')}>
                  {cms('site-layout.040.text', '8731')}
                </a>
                <a href={cms('site-layout.041.href', 'tel:+251970555354')}>
                  {cms('site-layout.042.text', '+251970555354')}
                </a>
              </div>
              <address>
                {cms('site-layout.043.text', 'Siti Mall, 5th Floor, Megenagna')}
                <br />
                {cms('site-layout.044.text', 'Addis Ababa, Ethiopia')}
              </address>
            </div>
          </div>
          <div className="unified-footer-bottom">
            <span>
              {cms('site-layout.045.text', '© ')}
              {new Date().getFullYear()}
              {cms('site-layout.046.text', 'Addissystems.')}
            </span>
            <span>
              {cms('site-layout.047.text', 'Built for business in Ethiopia.')}
            </span>
          </div>
        </div>
      </footer>
      {!['/tickets/new', '/contact', '/'].includes(path) && <ClientAssistant />}
    </>
  );
}
