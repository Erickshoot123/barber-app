const clientesMock = [
	{ id: "cliente-1", nombre: "Juan Perez", telefono: "555-0101", visitas: 8 },
	{ id: "cliente-2", nombre: "Luis Gomez", telefono: "555-0102", visitas: 4 }
];

export async function obtenerClientes() {
	return Promise.resolve(clientesMock);
}

export async function obtenerClientePorId(id) {
	const cliente = clientesMock.find((item) => item.id === id) || null;
	return Promise.resolve(cliente);
}
