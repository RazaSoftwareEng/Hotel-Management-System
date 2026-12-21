import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from './lib/api';
import { PublicLayout } from './public/PublicLayout';
import { HomePage } from './public/HomePage';
import { FeaturesPage } from './public/FeaturesPage';
import { ServicesPage } from './public/ServicesPage';
import { AboutPage } from './public/AboutPage';
import { ContactPage } from './public/ContactPage';
import { NotFoundPage } from './public/NotFoundPage';
import { Spinner } from './components/ui';
import './styles.css';

// The admin panel is a separate chunk, downloaded only when someone opens /admin.
const AdminApp = lazy(() => import('./admin/AdminApp'));
// Guest portal: phone-first app for in-house guests, also its own chunk.
const GuestApp = lazy(() => import('./guest/GuestApp'));
// One sign-in page for every user (hotel team and guests).
const SignInPage = lazy(() => import('./auth/SignInPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
    },
  },
});

const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'features', element: <FeaturesPage /> },
      { path: 'services', element: <ServicesPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: 'login',
    element: (
      <Suspense fallback={<Spinner />}>
        <SignInPage />
      </Suspense>
    ),
  },
  {
    path: 'guest/*',
    element: (
      <Suspense fallback={<Spinner />}>
        <GuestApp />
      </Suspense>
    ),
  },
  {
    path: 'admin/*',
    element: (
      <Suspense fallback={<Spinner />}>
        <AdminApp />
      </Suspense>
    ),
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
