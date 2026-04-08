import { useEffect, useState } from "react";
import { getServicesCatalog } from "../../services/appointmentsService";
import "./landing-page.css";

export default function ServicesSection() {
  const [services, setServices] = useState([]);

  useEffect(() => {
    const loadServices = async () => {
      const catalog = await getServicesCatalog();
      setServices(catalog);
    };

    loadServices();
  }, []);

  return (
    <section className="landing-section" aria-labelledby="services-heading">
      <div className="section-header">
        <p className="section-tag">Services</p>
        <h2 id="services-heading">Premium services for discerning clients</h2>
        <p>
          Each service includes style advice so your client leaves with a look that stands out.
        </p>
      </div>

      <div className="services-grid">
        {services.map((service) => (
          <article className="service-card" key={service.id}>
            <div className="service-card-top">
              <h3>{service.name}</h3>
              <strong>${service.price}</strong>
            </div>
            <p>Premium service for gentlemen with professional attention.</p>
            <div className="service-card-meta">
              <span>{service.durationMinutes} min</span>
              <button type="button">Book</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
