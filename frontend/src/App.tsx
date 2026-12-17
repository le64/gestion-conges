import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import Login from './pages/login';
import Dashboard from './pages/dashboard';
import MesConges from './pages/mesConges';
import NouvelleDemande from './pages/nouvelleDemande';
import EspaceChef from './pages/espaceChef';
import EspaceRH from './pages/espaceRH';
import AuthenticatedLayout from './components/AuthenticatedLayout';
import { readStoredUser } from './services/auth';

function RoleRoute({ role, children }: { role: 'SERVICE_CHIEF' | 'HR_MANAGER'; children: ReactNode }) {
  const user = readStoredUser();
  if (!user) return <Navigate to="/" replace />;
  if (user.role !== role) return <Navigate to="/dashboard" replace />;
  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route element={<AuthenticatedLayout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/mes-conges" element={<MesConges />} />
          <Route path="/nouvelle-demande" element={<NouvelleDemande />} />
          <Route
            path="/espace-chef"
            element={<RoleRoute role="SERVICE_CHIEF"><EspaceChef /></RoleRoute>}
          />
          <Route
            path="/espace-rh"
            element={<RoleRoute role="HR_MANAGER"><EspaceRH /></RoleRoute>}
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;