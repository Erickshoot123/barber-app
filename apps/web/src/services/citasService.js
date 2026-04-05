const citasMock = [
	{
		id: "cita-1",
		cliente: "Juan Perez",
		barbero: "Carlos",
		servicio: "Corte clasico",
		hora: "10:00",
		estado: "pendiente"
	}
];

export async function obtenerCitas() {
	return Promise.resolve(citasMock);
}

export async function crearCita(cita) {
	const nuevaCita = {
		id: `cita-${Date.now()}`,
		estado: "pendiente",
		...cita
	};

	citasMock.push(nuevaCita);
	return Promise.resolve(nuevaCita);
}

export async function cancelarCita(id) {
	const index = citasMock.findIndex((cita) => cita.id === id);
	if (index === -1) {
		return Promise.resolve(null);
	}

	citasMock[index] = {
		...citasMock[index],
		estado: "cancelada"
	};

	return Promise.resolve(citasMock[index]);
}
