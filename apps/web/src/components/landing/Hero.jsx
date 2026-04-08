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
          <p className="hero-kicker">Premium Barber Shop</p>
          <h1 className="hero-title">Precision cuts to elevate your style</h1>
          <p className="hero-subtitle">
            Book in seconds with your favorite barber and enjoy a classic experience with a modern finish.
          </p>
          <Link className="hero-cta" to="/citas" onClick={handleClick}>
            Book Appointment
          </Link>
        </div>
      </div>
    </section>
  );
}
