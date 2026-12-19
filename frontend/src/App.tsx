import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { PageLoader } from '@/components/PageLoader'
import { RequireAuth } from '@/features/auth/RequireAuth'

// Each page is its own chunk: the login page does not download the product list code.
const LoginPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })))
const ProductsPage = lazy(() => import('@/features/products/ProductsPage').then((m) => ({ default: m.ProductsPage })))
const ProductCreatePage = lazy(() => import('@/features/products/ProductCreatePage').then((m) => ({ default: m.ProductCreatePage })))

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

function AppRoutes() {
  // A new key per page clears the error screen when the user navigates elsewhere.
  const { pathname } = useLocation()
  return (
    <ErrorBoundary key={pathname}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/produtos" element={<ProductsPage />} />
            <Route path="/produtos/novo" element={<ProductCreatePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/produtos" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
