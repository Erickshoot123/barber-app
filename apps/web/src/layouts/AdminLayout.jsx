import Navigation from "../components/Navigation";
import AdminNotificationToasts from "../components/admin/AdminNotificationToasts";
import PWAInstallPrompt from "../components/common/PWAInstallPrompt";
import "./AdminLayout.css";

export default function AdminLayout({ children }) {
  return (
    <div className="admin-layout">
      <Navigation />
      <div className="admin-content-wrapper">
        <main className="admin-main">{children}</main>
      </div>
      <AdminNotificationToasts />
      <PWAInstallPrompt />
    </div>
  );
}
