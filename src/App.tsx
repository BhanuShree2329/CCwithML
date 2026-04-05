import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import OTPVerificationPage from "./pages/OTPVerificationPage";
import NGOsPage from "./pages/NGOsPage";
import NotFound from "./pages/NotFound";

import ElderDashboard from "./pages/dashboards/ElderDashboard";
import CaretakerDashboard from "./pages/dashboards/CaretakerDashboard";
import NGODashboard from "./pages/dashboards/NGODashboard";
import AdminDashboard from "./pages/dashboards/AdminDashboard";
import OrphanDashboard from "./pages/dashboards/OrphanDashboard";
import CareRequestForm from "./pages/CareRequestForm";
import OrphanRequestForm from "./pages/OrphanRequestForm";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/otp-verify" element={<OTPVerificationPage />} />
          <Route path="/ngos" element={<NGOsPage />} />

          {/* Role-guarded dashboards */}
          <Route path="/dashboard/admin" element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <AdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/dashboard/elder" element={
            <ProtectedRoute allowedRoles={["elder"]}>
              <ElderDashboard />
            </ProtectedRoute>
          } />
          <Route path="/dashboard/caretaker" element={
            <ProtectedRoute allowedRoles={["caretaker"]}>
              <CaretakerDashboard />
            </ProtectedRoute>
          } />
          <Route path="/dashboard/ngo" element={
            <ProtectedRoute allowedRoles={["ngo"]}>
              <NGODashboard />
            </ProtectedRoute>
          } />
          <Route path="/dashboard/orphan" element={
            <ProtectedRoute allowedRoles={["orphan"]}>
              <OrphanDashboard />
            </ProtectedRoute>
          } />

          {/* Role-guarded forms */}
          <Route path="/care-request/new" element={
            <ProtectedRoute allowedRoles={["elder"]}>
              <CareRequestForm />
            </ProtectedRoute>
          } />
          <Route path="/orphan-request/new" element={
            <ProtectedRoute allowedRoles={["orphan"]}>
              <OrphanRequestForm />
            </ProtectedRoute>
          } />

          {/* Catch-all */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
