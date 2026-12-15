import { motion } from "@/config/theme";

export function flyToCart(from: DOMRect, imageSrc?: string) {
  if (!motion.enabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = document.querySelector("[data-cart-target]")?.getBoundingClientRect();
  if (!target || target.bottom > window.innerHeight || target.top < 0 || !target.width) return;

  const particle = document.createElement(imageSrc ? "img" : "span");
  if (particle instanceof HTMLImageElement) {
    particle.src = imageSrc ?? "";
    particle.alt = "";
  }
  particle.setAttribute("aria-hidden", "true");
  particle.className = "pointer-events-none fixed z-40 size-6 rounded-full bg-primary object-cover";
  particle.style.left = `${from.x + from.width / 2 - 12}px`;
  particle.style.top = `${from.y + from.height / 2 - 12}px`;
  document.body.append(particle);
  const dx = target.x + target.width / 2 - (from.x + from.width / 2);
  const dy = target.y + target.height / 2 - (from.y + from.height / 2);
  const animation = particle.animate([
    { offset: 0, transform: "translate(0, 0) scale(1)", opacity: 1 },
    { offset: 0.45, transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 42}px) scale(0.85)`, opacity: 1 },
    { offset: 1, transform: `translate(${dx}px, ${dy}px) scale(0.3)`, opacity: 0 },
  ], { duration: 450, easing: "ease-in-out" });
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const stop = () => { if (preference.matches) animation.cancel(); };
  preference.addEventListener("change", stop);
  const clean = () => {
    preference.removeEventListener("change", stop);
    particle.remove();
  };
  void animation.finished.then(clean, clean);
}
