import { Link } from "react-router-dom";
import "./hero.css";

const HERO_BG_IMAGE =
  "https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=1880&q=80";

export default function Hero({ onScrollToBooking }) {
  const handleClick = (event) => {
    if (typeof onScrollToBooking === "function") {
      event.preventDefault();
      onScrollToBooking();
    }
  };

  return (
    <section className="hero" style={{ backgroundImage: `url(${HERO_BG_IMAGE})` }}>
      <div className="hero-overlay" />
      <div className="container">
        <div className="hero-content">
          <p className="hero-kicker">Barberia premium</p>
          <h1 className="hero-title">Cortes de precision para destacar tu estilo</h1>
          <p className="hero-subtitle">
            Reserva en segundos con tu barbero favorito y vive una experiencia clasica con acabado
            moderno.
          </p>
          <Link className="hero-cta" to="/citas" onClick={handleClick}>
            Agendar Cita
          </Link>
        </div>
      </div>
    </section>
  );
}
