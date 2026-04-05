import { useRef } from "react";
import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import Hero from "../components/landing/Hero";
import ServicesSection from "../components/landing/ServicesSection";
import BookingWizard from "../components/landing/BookingWizard";
import { useGsapAnimations } from "../hooks/useGsapAnimations";

gsap.registerPlugin(ScrollToPlugin);

export default function Dashboard() {
	const landingRef = useRef(null);
	const bookingRef = useRef(null);

	const scrollToBooking = () => {
		const target = bookingRef.current;
		if (!target) return;

		gsap.to(window, {
			scrollTo: { y: target, autoKill: false },
			duration: 1,
			ease: "power3.out"
		});
	};

	useGsapAnimations(landingRef);

	return (
		<div ref={landingRef} className="landing-root">
			<div className="side-accent left" aria-hidden="true" />
			<div className="side-accent right" aria-hidden="true" />
			<Hero onScrollToBooking={scrollToBooking} />
			<ServicesSection />
			<div ref={bookingRef}>
				<BookingWizard />
			</div>
		</div>
	);
}
