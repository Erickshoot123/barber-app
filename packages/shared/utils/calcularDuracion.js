export function calcularDuracion(servicios = []) {
	return servicios.reduce((total, servicio) => {
		const duracion = Number(servicio?.duracionMin || 0);
		return total + duracion;
	}, 0);
}
