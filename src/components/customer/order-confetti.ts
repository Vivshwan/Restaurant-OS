export function burst(container: HTMLElement) {
  const animations = Array.from({ length: 24 }, (_, index) => {
    const particle = document.createElement("span");
    particle.className = "absolute top-1/2 left-1/2 size-1.5 rounded-sm bg-primary";
    const angle = index * Math.PI / 12;
    const reach = 38 + (index % 5) * 12;
    const x = Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach;
    container.append(particle);
    const animation = particle.animate([
      { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
      { offset: 0.55, transform: `translate(${x}px, ${y - 30}px) rotate(150deg)`, opacity: 1 },
      { transform: `translate(${x * 1.3}px, ${y + 36}px) rotate(300deg)`, opacity: 0 },
    ], { duration: 1200, easing: "ease-out" });
    const remove = () => particle.remove();
    void animation.finished.then(remove, remove);
    return animation;
  });
  return () => animations.forEach((animation) => animation.cancel());
}
