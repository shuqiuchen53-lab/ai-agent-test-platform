import { HashRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import PrdManagement from './pages/PrdManagement';
import Rag from './pages/Rag';
import Cases from './pages/Cases';
import Execution from './pages/Execution';
import Reports from './pages/Reports';
import Users from './pages/Users';
import PromptTemplates from './pages/PromptTemplates';
import EnvConfig from './pages/EnvConfig';
import Logs from './pages/Logs';

function ProtectedLayout() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-center">加载中…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Layout>
      <Outlet />
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/prd" element={<PrdManagement />} />
            <Route path="/rag" element={<Rag />} />
            <Route path="/cases" element={<Cases />} />
            <Route path="/execution" element={<Execution />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/users" element={<Users />} />
            <Route path="/prompts" element={<PromptTemplates />} />
            <Route path="/env" element={<EnvConfig />} />
            <Route path="/logs" element={<Logs />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}
