import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import InventoryPage from './pages/InventoryPage';
import ProductionPage from './pages/ProductionPage';
import QualityControlPage from './pages/QualityControlPage';
import FinishedGoodsPage from './pages/FinishedGoodsPage';
import HelpdeskPage from './pages/HelpdeskPage';
import FinancePage from './pages/FinancePage';
import HrmPage from './pages/HrmPage';
import UserManagementPage from './pages/UserManagementPage';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="production" element={<ProductionPage />} />
            <Route path="quality-control" element={<QualityControlPage />} />
            <Route path="finished-goods" element={<FinishedGoodsPage />} />
            <Route path="helpdesk" element={<HelpdeskPage />} />
            <Route path="finance" element={<FinancePage />} />
            <Route path="hrm" element={<HrmPage />} />
            <Route path="users" element={<UserManagementPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
