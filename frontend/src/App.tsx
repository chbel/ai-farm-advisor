import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth/AuthContext";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import { AssistantPage } from "./pages/AssistantPage";
import { AuthPage } from "./pages/AuthPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DiseasePage } from "./pages/DiseasePage";
import { FarmFormPage } from "./pages/FarmFormPage";
import { FarmPage } from "./pages/FarmPage";
import { ProfilePage } from "./pages/ProfilePage";
import { SettingsPage } from "./pages/SettingsPage";

export function App() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="center"><Spinner /></div>;
  if (!user) return <AuthPage />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="farms/new" element={<FarmFormPage />} />
        <Route path="farms/:farmId" element={<FarmPage />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="disease" element={<DiseasePage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
