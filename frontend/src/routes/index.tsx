import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation, useParams } from 'react-router-dom';
import { GlobalScrollReset } from '../components/common/GlobalScrollReset';
import { StudioRouteError } from '../components/common/StudioErrorBoundary';

function LegacyShop() {
  const { pathname, search, hash } = useLocation();
  return <Navigate replace to={pathname.replace(/^\/nfc-cards/i, '/shop') + search + hash} />;
}

// Lazy-load heavy layouts and feature pages so public profile routes (/:slug)
// never download Design Studio (Fabric.js / Three.js), Admin, or Dashboard bundles.
const PublicLayout = lazy(() =>
  import('../layouts/PublicLayout').then((m) => ({ default: m.PublicLayout })),
);
const AppLayout = lazy(() =>
  import('../layouts/AppLayout').then((m) => ({ default: m.AppLayout })),
);
const ProtectedRoute = lazy(() =>
  import('../components/auth/ProtectedRoute').then((m) => ({ default: m.ProtectedRoute })),
);
const HomePage = lazy(() => import('../pages/HomePage').then((m) => ({ default: m.HomePage })));
const BenefitsPage = lazy(() => import('../pages/BenefitsPage').then((m) => ({ default: m.BenefitsPage })));
const LoginPage = lazy(() => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('../pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const VerifyOtpPage = lazy(() =>
  import('../pages/VerifyOtpPage').then((m) => ({ default: m.VerifyOtpPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('../pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);
const DashboardPage = lazy(() => import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ProfilePage = lazy(() => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const NotificationsPage = lazy(() =>
  import('../pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
);
const TeamsPage = lazy(() => import('../pages/dashboard/TeamsPage').then((m) => ({ default: m.TeamsPage })));
const CompanyPage = lazy(() => import('../pages/dashboard/CompanyPage').then((m) => ({ default: m.CompanyPage })));
const PublicProfilePage = lazy(() =>
  import('../pages/PublicProfilePage').then((m) => ({ default: m.PublicProfilePage })),
);
const CardsPage = lazy(() => import('../pages/CardsPage').then((m) => ({ default: m.CardsPage })));
const LeadsPage = lazy(() => import('../pages/LeadsPage').then((m) => ({ default: m.LeadsPage })));
const TemplatesPage = lazy(() => import('../pages/TemplatesPage').then((m) => ({ default: m.TemplatesPage })));
const PricingPage = lazy(() => import('../pages/PricingPage').then((m) => ({ default: m.PricingPage })));
const BuilderPage = lazy(() => import('../pages/BuilderPage').then((m) => ({ default: m.BuilderPage })));
const AdminDashboardPage = lazy(() =>
  import('../pages/admin/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminProfilesPage = lazy(() =>
  import('../pages/admin/AdminProfilesPage').then((m) => ({
    default: m.AdminProfilesPage,
  })),
);
const AdminProductsPage = lazy(() =>
  import('../pages/admin/AdminProductsPage').then((m) => ({
    default: m.AdminProductsPage,
  })),
);
const AdminCouponsPage = lazy(() =>
  import('../pages/admin/AdminCouponsPage').then((m) => ({
    default: m.AdminCouponsPage,
  })),
);
const AdminShippingPage = lazy(() =>
  import('../pages/admin/AdminShippingPage').then((m) => ({
    default: m.AdminShippingPage,
  })),
);
const AdminTaxPage = lazy(() =>
  import('../pages/admin/AdminTaxPage').then((m) => ({
    default: m.AdminTaxPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import('../pages/admin/AdminUsersPage').then((m) => ({
    default: m.AdminUsersPage,
  })),
);
const AdminOrdersPage = lazy(() =>
  import('../pages/admin/AdminOrdersPage').then((m) => ({
    default: m.AdminOrdersPage,
  })),
);
const AdminCardsPage = lazy(() =>
  import('../pages/admin/AdminCardsPage').then((m) => ({
    default: m.AdminCardsPage,
  })),
);
const AdminPlansPage = lazy(() =>
  import('../pages/admin/AdminPlansPage').then((m) => ({
    default: m.AdminPlansPage,
  })),
);
const AdminTemplatesPage = lazy(() =>
  import('../pages/admin/AdminTemplatesPage').then((m) => ({
    default: m.AdminTemplatesPage,
  })),
);
const AdminTemplatePreviewFramePage = lazy(() =>
  import('../pages/admin/AdminTemplatePreviewFramePage').then((m) => ({
    default: m.AdminTemplatePreviewFramePage,
  })),
);
const AdminTicketsPage = lazy(() =>
  import('../pages/admin/AdminTicketsPage').then((m) => ({
    default: m.AdminTicketsPage,
  })),
);
const AdminRolesPage = lazy(() =>
  import('../pages/admin/AdminRolesPage').then((m) => ({ default: m.AdminRolesPage })),
);
const DesignStudioPage = lazy(() =>
  import('../pages/DesignStudioPage').then((m) => ({ default: m.DesignStudioPage })),
);
const CheckoutPage = lazy(() => import('../pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const OrderConfirmationPage = lazy(() =>
  import('../pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage })),
);
const OrdersPage = lazy(() => import('../pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const SupportPage = lazy(() => import('../pages/SupportPage').then((m) => ({ default: m.SupportPage })));
const OrderTrackingPage = lazy(() =>
  import('../pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })),
);
const NfcCardsPage = lazy(() => import('../pages/NfcCardsPage').then((m) => ({ default: m.NfcCardsPage })));
const DashboardShopPage = lazy(() =>
  import('../pages/DashboardShopPage').then((m) => ({ default: m.DashboardShopPage })),
);
const NfcProductDetailPage = lazy(() =>
  import('../pages/NfcProductDetailPage').then((m) => ({ default: m.NfcProductDetailPage })),
);
const NfcResolvePage = lazy(() =>
  import('../pages/NfcResolvePage').then((m) => ({ default: m.NfcResolvePage })),
);
const PostPurchaseProfileSetupPage = lazy(() =>
  import('../pages/PostPurchaseProfileSetupPage').then((m) => ({
    default: m.PostPurchaseProfileSetupPage,
  })),
);
const CardArtworkGalleryPage = import.meta.env.DEV
  ? lazy(() =>
    import('../pages/dev/CardArtworkGalleryPage').then((m) => ({
      default: m.CardArtworkGalleryPage,
    })),
  )
  : null;

function RouteSuspenseFallback() {
  return (
    <div
      className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center p-4"
      aria-busy="true"
      aria-label="Loading"
    >
      <div className="flex items-center gap-2" role="status">
        <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)] animate-bounce [animation-delay:-0.3s]" />
        <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)] animate-bounce [animation-delay:-0.15s]" />
        <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)] animate-bounce" />
      </div>
    </div>
  );
}

function RootScrollBoundary() {
  return (
    <>
      <GlobalScrollReset />
      <Suspense fallback={<RouteSuspenseFallback />}>
        <Outlet />
      </Suspense>
    </>
  );
}

function LegacyProfileRedirect() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  if (!slug) return <Navigate to="/" replace />;
  return (
    <Navigate
      to={`/${encodeURIComponent(slug)}${location.search}${location.hash}`}
      replace
    />
  );
}

export const router = createBrowserRouter([
  {
    element: <RootScrollBoundary />,
    children: [
      // Public Pages (Unified Monochrome PublicLayout with SiteNavbar & SiteFooter)
      {
        element: <PublicLayout />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/benefits', element: <BenefitsPage /> },
          { path: '/nfc-cards/*', element: <LegacyShop /> },
          { path: '/shop', element: <NfcCardsPage /> },
          { path: '/shop/:slug', element: <NfcProductDetailPage /> },
          { path: '/templates', element: <TemplatesPage /> },
          { path: '/templates/:id', element: <TemplatesPage /> },
          { path: '/pricing', element: <Navigate to="/plans" replace /> },
          { path: '/plans', element: <PricingPage /> },
          { path: '/features', element: <Navigate to="/benefits" replace /> },
          { path: '/how-it-works', element: <HomePage /> },
          { path: '/about', element: <HomePage /> },
          { path: '/contact', element: <HomePage /> },
          { path: '/faq', element: <HomePage /> },
          { path: '/nfc-business-card', element: <HomePage /> },
          { path: '/digital-business-card', element: <HomePage /> },
        ],
      },

      // Auth Routes
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/verify-otp', element: <VerifyOtpPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/staff/login', element: <Navigate to="/login?redirect=/staff/dashboard" replace /> },

      // Legacy Admin/Support Redirects
      { path: '/portal-x', element: <Navigate to="/admin" replace /> },
      { path: '/portal-x/*', element: <Navigate to="/admin" replace /> },
      { path: '/staff/dashboard', element: <Navigate to="/admin/tickets" replace /> },
      { path: '/staff/*', element: <Navigate to="/admin/tickets" replace /> },

      // Unified App Shell (User + Role-Gated Admin Routes)
      {
        element: <AppLayout />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/profile', element: <ProfilePage /> },
          { path: '/notifications', element: <NotificationsPage /> },
          { path: '/dashboard/teams', element: <TeamsPage /> },
          { path: '/dashboard/company', element: <CompanyPage /> },
          { path: '/dashboard/nfc-shop', element: <DashboardShopPage /> },
          { path: '/dashboard/my-nfc-cards', element: <CardsPage /> },
          { path: '/cards', element: <CardsPage /> },
          { path: '/orders', element: <OrdersPage /> },
          { path: '/orders/:id/track', element: <OrderTrackingPage /> },
          { path: '/orders/:id', element: <OrderTrackingPage /> },
          { path: '/support', element: <SupportPage /> },
          { path: '/support/:ticketId', element: <SupportPage /> },
          { path: '/leads', element: <LeadsPage /> },
          { path: '/qr', element: <Navigate to="/dashboard" replace /> },
          { path: '/settings', element: <DashboardPage /> },

          // Admin Routes (super_admin, admin, support_admin)
          {
            element: (
              <ProtectedRoute
                allowedRoles={['super_admin', 'admin', 'support_admin']}
                redirectTo="/"
              />
            ),
            children: [
              { path: '/admin', element: <AdminDashboardPage /> },
              { path: '/admin/dashboard', element: <Navigate to="/admin" replace /> },
              { path: '/admin/profiles', element: <AdminProfilesPage /> },
              { path: '/admin/cards', element: <AdminCardsPage /> },
              { path: '/admin/orders', element: <AdminOrdersPage /> },
              { path: '/admin/products', element: <AdminProductsPage /> },
              { path: '/admin/coupons', element: <AdminCouponsPage /> },
              { path: '/admin/shipping', element: <AdminShippingPage /> },
              { path: '/admin/tax', element: <AdminTaxPage /> },
              { path: '/admin/users', element: <AdminUsersPage /> },
              { path: '/admin/plans', element: <AdminPlansPage /> },
              { path: '/admin/templates', element: <AdminTemplatesPage /> },
              {
                path: '/admin/templates/preview-frame/:id',
                element: <AdminTemplatePreviewFramePage />,
              },
              { path: '/admin/tickets', element: <AdminTicketsPage /> },
            ],
          },

          // Roles & Permissions (super_admin and admin only)
          {
            element: <ProtectedRoute allowedRoles={['super_admin', 'admin']} redirectTo="/" />,
            children: [{ path: '/admin/roles', element: <AdminRolesPage /> }],
          },
        ],
      },

      // Post-Purchase Digital Profile Setup & Card Attachment (Protected)
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/profile-setup', element: <PostPurchaseProfileSetupPage /> },
          { path: '/checkout', element: <CheckoutPage /> },
          { path: '/orders/:id/confirmation', element: <OrderConfirmationPage /> },
          { path: '/builder/:id', element: <BuilderPage />, errorElement: <StudioRouteError /> },
          { path: '/builder/new', element: <BuilderPage />, errorElement: <StudioRouteError /> },
        ],
      },
      { path: '/journey', element: <Navigate to="/shop" replace /> },

      // Live NFC Card Design Studio
      { path: '/studio', element: <DesignStudioPage /> },
      { path: '/studio/:productId', element: <DesignStudioPage /> },

      ...(CardArtworkGalleryPage
        ? [{ path: '/dev/card-artwork', element: <CardArtworkGalleryPage /> }]
        : []),

      // Legacy Public Profile Redirects (/p/:slug and /b/:slug -> /:slug, preserving query params)
      { path: '/p/:slug', element: <LegacyProfileRedirect /> },
      { path: '/b/:slug', element: <LegacyProfileRedirect /> },
      { path: '/nfc/:token', element: <NfcResolvePage /> },
      { path: '/claim/:token', element: <RegisterPage /> },

      // Nested Company Staff Profile (www.taptch.com/[companyName]/[staffName])
      { path: '/:companySlug/:staffSlug', element: <PublicProfilePage /> },

      // Universal Public Profile & Root NFC Card Resolution (/:cardId — must be last before fallback)
      { path: '/:cardId', element: <NfcResolvePage /> },

      // Fallback
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
