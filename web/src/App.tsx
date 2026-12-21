import { useCallback, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { wagmiConfig } from './lib/wagmi';
import { I18nProvider } from './lib/i18n';
import { LandingPage } from './pages/LandingPage';
import { DocsPage } from './pages/DocsPage';
import { SetupWizard } from './pages/SetupWizard';
import { CheckoutPage } from './pages/CheckoutPage';
import { PaymentLinkLanding } from './pages/PaymentLinkLanding';
import { AdminDashboard } from './pages/AdminDashboard';
import { SeoArticlePage } from './pages/SeoArticlePage';

const queryClient = new QueryClient();

function RouterView() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path);
    setPathname(new URL(path, window.location.origin).pathname);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (pathname === '/' || pathname === '' || pathname === '/landing') {
    return <LandingPage onNavigate={navigate} />;
  }

  if (pathname === '/docs') {
    return <DocsPage onNavigate={navigate} />;
  }

  if (
    pathname === '/vs' ||
    pathname.startsWith('/vs/') ||
    pathname === '/guides' ||
    pathname.startsWith('/guides/') ||
    pathname === '/blog' ||
    pathname.startsWith('/blog/') ||
    /^\/(zh-tw|zh-cn|ja|ko)\/(blog|vs|guides)(\/|$)/.test(pathname)
  ) {
    return <SeoArticlePage pathname={pathname} onNavigate={navigate} />;
  }

  if (pathname === '/setup') {
    return <SetupWizard onNavigate={navigate} />;
  }

  if (pathname.startsWith('/p/')) {
    const slug = decodeURIComponent(pathname.slice(3).replace(/\/+$/, ''));
    return <PaymentLinkLanding slug={slug} onNavigate={navigate} />;
  }

  if (pathname.startsWith('/checkout/')) {
    const orderId = decodeURIComponent(pathname.slice(10).replace(/\/+$/, ''));
    return <CheckoutPage orderId={orderId} />;
  }

  if (pathname.startsWith('/pay/')) {
    const orderId = decodeURIComponent(pathname.slice(5).replace(/\/+$/, ''));
    return <CheckoutPage orderId={orderId} />;
  }

  return <AdminDashboard onNavigate={navigate} />;
}

export default function App() {
  return (
    <I18nProvider>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <RouterView />
        </QueryClientProvider>
      </WagmiProvider>
    </I18nProvider>
  );
}
