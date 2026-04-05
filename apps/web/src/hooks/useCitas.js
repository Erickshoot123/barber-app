import { useEffect, useState } from "react";
import { obtenerCitas } from "../services/citasService";

export function useCitas() {
	const [citas, setCitas] = useState([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		let isMounted = true;

		async function load() {
			try {
				const data = await obtenerCitas();
				if (isMounted) {
					setCitas(data);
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

	return { citas, loading };
}
