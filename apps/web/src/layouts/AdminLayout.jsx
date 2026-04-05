import Navigation from "../components/Navigation";
import "./AdminLayout.css";

export default function AdminLayout({ children }) {
  return (
    <div className="admin-layout">
      <Navigation />
      <div className="admin-content-wrapper">
        <main className="admin-main">{children}</main>
      </div>
    </div>
  );
}
