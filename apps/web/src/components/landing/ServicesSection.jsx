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
        <p className="section-tag">Servicios</p>
        <h2 id="services-heading">Servicios premium para clientes exigentes</h2>
        <p>
          Cada servicio incluye asesoria de estilo para que el cliente salga con un look que se note.
        </p>
      </div>

      <div className="services-grid">
        {services.map((service) => (
          <article className="service-card" key={service.id}>
            <div className="service-card-top">
              <h3>{service.name}</h3>
              <strong>${service.price}</strong>
            </div>
            <p>Servicio premium para caballeros con atencion profesional.</p>
            <div className="service-card-meta">
              <span>{service.durationMinutes} min</span>
              <button type="button">Reservar</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
