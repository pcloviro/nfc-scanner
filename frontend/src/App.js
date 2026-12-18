import "@/App.css";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AdminProvider, useAdmin } from "@/context/AdminContext";
import { Header } from "@/components/Header";
import { AdminLoginDialog } from "@/components/AdminLoginDialog";
import Home from "@/pages/Home";
import ToolAction from "@/pages/ToolAction";
import Dashboard from "@/pages/admin/Dashboard";
import ToolsList from "@/pages/admin/ToolsList";
import ToolForm from "@/pages/admin/ToolForm";
import Borrowers from "@/pages/admin/Borrowers";
import History from "@/pages/admin/History";
import Settings from "@/pages/admin/Settings";

const AdminLayout = () => {
  const { isAdmin } = useAdmin();
  if (!isAdmin) return <Navigate to="/" replace />;
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
      <Outlet />
    </div>
  );
};

function App() {
  return (
    <div className="App grid-bg">
      <BrowserRouter>
        <AdminProvider>
          <Header />
          <main>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/outil/:id" element={<ToolAction />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="outils" element={<ToolsList />} />
                <Route path="outils/nouveau" element={<ToolForm />} />
                <Route path="outils/:id" element={<ToolForm />} />
                <Route path="emprunteurs" element={<Borrowers />} />
                <Route path="historique" element={<History />} />
                <Route path="reglages" element={<Settings />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <AdminLoginDialog />
          <Toaster theme="dark" position="top-center" richColors toastOptions={{ style: { fontSize: "16px" } }} />
        </AdminProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;
