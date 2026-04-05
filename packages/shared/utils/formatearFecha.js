export function formatearFecha(fecha, locale = "es-MX") {
	const date = typeof fecha === "string" ? new Date(fecha) : fecha;

	return new Intl.DateTimeFormat(locale, {
		weekday: "long",
		day: "numeric",
		month: "long",
		hour: "2-digit",
		minute: "2-digit"
	}).format(date);
}
