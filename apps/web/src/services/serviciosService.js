const serviciosMock = [
	{ id: "srv-1", nombre: "Corte", precio: 80, duracionMin: 45 },
	{ id: "srv-2", nombre: "Barba", precio: 50, duracionMin: 30 },
	{ id: "srv-3", nombre: "Combo", precio: 120, duracionMin: 70 }
];

export async function obtenerServicios() {
	return Promise.resolve(serviciosMock);
}

export async function guardarServicio(servicio) {
	if (!servicio?.id) {
		const nuevoServicio = { id: `srv-${Date.now()}`, ...servicio };
		serviciosMock.push(nuevoServicio);
		return Promise.resolve(nuevoServicio);
	}

	const index = serviciosMock.findIndex((item) => item.id === servicio.id);
	if (index === -1) {
		return Promise.resolve(null);
	}

	serviciosMock[index] = {
		...serviciosMock[index],
		...servicio
	};

	return Promise.resolve(serviciosMock[index]);
}
