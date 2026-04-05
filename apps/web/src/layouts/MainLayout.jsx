import Navigation from "../components/Navigation";
import "./MainLayout.css";

export default function MainLayout({ children }) {
  return (
    <div className="main-layout">
      <Navigation />
      <main className="main-content">{children}</main>
    </div>
  );
}
