import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BetaAnnouncementModal, CaptchaGate } from './components/EntryGates';
import { Footer } from './components/Footer';
import { IntegrityGuard } from './components/IntegrityGuard';
import { IntroCurtain } from './components/IntroCurtain';
import { Navbar } from './components/Navbar';
import { ScrollProgress } from './components/ScrollProgress';
import { SearchOverlay } from './components/SearchOverlay';
import { SmoothScroll } from './components/SmoothScroll';
import { AppProvider, useApp } from './context/AppContext';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CheckoutPage } from './pages/CheckoutPage';
import {
  AboutPage,
  BlogDetailPage,
  BlogPage,
  ContactPage,
  RequestProductPage,
} from './pages/CommunityPages';
import { HomePage } from './pages/HomePage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { StorePage } from './pages/StorePage';

function RouterView() {
  const { route } = useApp();
  const cleanPath = route.split('?')[0];

  if (cleanPath === '/' || cleanPath === '') return <HomePage />;
  if (cleanPath === '/store') return <StorePage />;
  if (cleanPath === '/categories') return <CategoriesPage />;
  if (cleanPath.startsWith('/product/')) {
    return <ProductDetailPage productId={cleanPath.replace('/product/', '')} />;
  }
  if (cleanPath.startsWith('/checkout/')) {
    return <CheckoutPage productId={cleanPath.replace('/checkout/', '')} />;
  }
  if (cleanPath.startsWith('/orders/')) {
    return <OrderDetailPage orderId={cleanPath.replace('/orders/', '')} />;
  }
  if (cleanPath === '/account') return <AccountPage />;
  if (cleanPath === '/request') return <RequestProductPage />;
  if (cleanPath === '/blog') return <BlogPage />;
  if (cleanPath.startsWith('/blog/')) {
    return <BlogDetailPage slug={cleanPath.replace('/blog/', '')} />;
  }
  if (cleanPath === '/about') return <AboutPage />;
  if (cleanPath === '/contact') return <ContactPage />;
  if (cleanPath === '/admin') return <AdminDashboardPage />;

  return <HomePage />;
}

export default function App() {
  return (
    <AppProvider>
      <div id="vital-app-shell" className="relative flex min-h-screen flex-col">
        <SmoothScroll />
        <ScrollProgress />
        <AmbientBackdrop />
        <Navbar />
        <main className="relative z-10 flex-1">
          <RouterView />
        </main>
        <Footer />
        <SearchOverlay />
        <IntroCurtain />
        <BetaAnnouncementModal />
        <CaptchaGate />
      </div>
      <IntegrityGuard />
    </AppProvider>
  );
}
