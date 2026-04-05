import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const isDev = import.meta.env.DEV;

export function useGsapAnimations(rootRef) {
  const servicesObserverRef = useRef(null);

  useLayoutEffect(() => {
    const root = rootRef?.current;
    if (!root) return;

    const ctx = gsap.context(() => {
      const hero = root.querySelector(".hero");
      if (!hero) {
        if (isDev) console.warn("useGsapAnimations: .hero no encontrado");
        return;
      }

      const title = root.querySelector(".hero-title");
      const subtitle = root.querySelector(".hero-subtitle");
      const cta = root.querySelector(".hero-cta");

      // Hero initial parallax zoom
      gsap.fromTo(
        hero,
        { scale: 1.03 },
        { scale: 1, duration: 2, ease: "power2.out" }
      );

      // Background parallax on scroll
      gsap.to(hero, {
        backgroundPositionY: "40%",
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: 0.45
        }
      });

      if (title && subtitle && cta) {
        gsap.from([title, subtitle, cta], {
          y: 50,
          autoAlpha: 0,
          duration: 0.9,
          ease: "power3.out",
          stagger: 0.15,
          scrollTrigger: {
            trigger: hero,
            start: "top 70%",
            toggleActions: "play none none reverse"
          }
        });
      } else if (isDev) {
        console.warn("useGsapAnimations: elementos de texto del hero no encontrados");
      }

      const servicesSection = root.querySelector("[aria-labelledby='services-heading']");
      const createServicesAnimation = () => {
        const cards = root.querySelectorAll(".services-grid .service-card");
        if (!servicesSection || cards.length === 0) return false;

        gsap.from(cards, {
          y: 50,
          autoAlpha: 0,
          duration: 0.9,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: {
            trigger: servicesSection,
            start: "top 75%",
            toggleActions: "play none none reverse"
          }
        });

        return true;
      };

      if (!createServicesAnimation() && servicesSection) {
        servicesObserverRef.current = new MutationObserver(() => {
          if (createServicesAnimation()) {
            servicesObserverRef.current?.disconnect();
          }
        });

        servicesObserverRef.current.observe(servicesSection, { childList: true, subtree: true });
      }

      const leftAccent = root.querySelector(".side-accent.left");
      const rightAccent = root.querySelector(".side-accent.right");

      if (leftAccent && rightAccent) {
        gsap.to([leftAccent, rightAccent], {
          y: "+=35",
          duration: 16,
          ease: "none",
          repeat: -1,
          yoyo: true,
          scrollTrigger: {
            trigger: root,
            start: "top bottom",
            end: "bottom top",
            scrub: true
          }
        });
      }
    }, root);

    return () => {
      servicesObserverRef.current?.disconnect();
      servicesObserverRef.current = null;
      ctx.revert();
    };
  }, [rootRef]);
}

