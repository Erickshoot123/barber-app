// src/components/admin/ExportButtons.jsx
import { jsPDF } from "jspdf";
import "jspdf-autotable";
import autoTable from "jspdf-autotable"; // Importa la función directamente

const ExportButtons = ({ data = [], reportName = "Reporte_Financiero" }) => {
  const exportToCSV = () => {
    if (!data?.length) return;
    const headers = ["Fecha", "Cliente", "Servicio", "Barbero", "Precio"];
    const rows = data.map((item) => [
      item.appointmentDate || item.created_at || "",
      item.customerName || item.customer_name || "",
      item.serviceName || item.service_name || "",
      item.barberName || item.barber_name || "",
      Number(item.totalPrice || item.price || 0).toFixed(2)
    ]);
    const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.setAttribute("download", `${reportName}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportToPDF = () => {
    if (!data?.length) return;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    doc.setFontSize(16);
    doc.setTextColor("#e8d89e");
    doc.text("Premium Barber - Reporte de Ventas", 40, 45);
    doc.setFontSize(10);
    const cols = ["Fecha", "Cliente", "Servicio", "Monto"];
    const rows = data.map((item) => [
      new Date(item.appointmentDate || item.created_at || new Date()).toLocaleDateString(),
      item.customerName || item.customer_name || "",
      item.serviceName || item.service_name || "",
      `$${Number(item.totalPrice || item.price || 0).toFixed(2)}`
    ]);
     autoTable(doc, {
      head: [cols],
      body: rows,
      startY: 70,
      headStyles: { fillColor: [212, 175, 55], textColor: 30 },
      styles: { fontSize: 9, cellPadding: 6 },
      margin: { left: 40, right: 40 }
    });
    doc.save(`${reportName}.pdf`);
  };

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", margin: "1rem 0" }}>
      <button
        onClick={exportToPDF}
        style={{
          background: "linear-gradient(120deg, #d4af37, #f7d06c)",
          border: "2px solid #b38b2f",
          borderRadius: "0.7rem",
          color: "#1b150a",
          fontWeight: 700,
          letterSpacing: "0.02em",
          padding: "0.7rem 1rem",
          cursor: "pointer",
          boxShadow: "0 10px 20px rgba(0,0,0,0.25)",
          transition: "transform .16s ease, filter .16s ease"
        }}
        onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.03)")}
        onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1.0)")}
      >
        Descargar PDF
      </button>
      <button
        onClick={exportToCSV}
        style={{
          background: "#2a7f26",
          border: "2px solid #1f5e1b",
          borderRadius: "0.7rem",
          color: "#fff",
          fontWeight: 700,
          letterSpacing: "0.02em",
          padding: "0.7rem 1rem",
          cursor: "pointer",
          boxShadow: "0 10px 20px rgba(0,0,0,0.25)",
          transition: "transform .16s ease, filter .16s ease"
        }}
        onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.03)")}
        onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1.0)")}
      >
        Exportar CSV
      </button>
    </div>
  );
};

export default ExportButtons;