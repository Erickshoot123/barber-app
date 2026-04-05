import { useEffect, useState } from "react";
import { obtenerClientes } from "../services/clientesService";

export function useClientes() {
	const [clientes, setClientes] = useState([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let isMounted = true;

		async function load() {
			try {
				const data = await obtenerClientes();
				if (isMounted) {
					setClientes(data);
				}
			} finally {
				if (isMounted) {
					setLoading(false);
				}
			}
		}

		load();

		return () => {
			isMounted = false;
		};
	}, []);

	return { clientes, loading };
}
