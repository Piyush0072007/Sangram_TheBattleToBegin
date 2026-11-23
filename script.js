// SANGRAM landing page interactions.
document.addEventListener("DOMContentLoaded", () => {
  document.documentElement.classList.add("loaded");
  const roomCards = document.querySelectorAll(".room-card");
  if (!roomCards.length) return;

  // Reveal doors on keyboard focus; touch users can tap to open/close.
  roomCards.forEach((card) => {
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", (card.querySelector("h3")?.textContent || "Committee") + " — tap to reveal emblem");
    card.addEventListener("click", (event) => {
      if (window.matchMedia("(hover: none)").matches) {
        const wasOpen = card.classList.contains("door-open");
        roomCards.forEach((other) => other.classList.remove("door-open"));
        if (!wasOpen) card.classList.add("door-open");
      }
    });
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        card.classList.toggle("door-open");
      }
      if (event.key === "Escape") card.classList.remove("door-open");
    });
  });

  if ("IntersectionObserver" in window) {
    document.documentElement.classList.add("js-motion");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle("is-visible", entry.isIntersecting));
    }, { threshold: 0.18 });
    roomCards.forEach((card) => observer.observe(card));
  }

  // Decorative cash-award animation. Kept inside the awards section only.
  const moneyLayer = document.querySelector(".money-effects");
  if (moneyLayer && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const isMobile = window.matchMedia("(max-width: 700px)").matches;
    const noteCount = isMobile ? 5 : 9;
    const coinCount = isMobile ? 5 : 9;

    for (let i = 0; i < noteCount + coinCount; i++) {
      const isNote = i < noteCount;
      const particle = document.createElement("span");
      particle.className = isNote ? "money-note" : "money-coin";
      if (!isNote) particle.textContent = "₹";

      particle.style.setProperty("--x", `${5 + Math.random() * 90}%`);
      particle.style.setProperty("--drift", `${-65 + Math.random() * 130}px`);
      particle.style.setProperty("--tilt", `${-35 + Math.random() * 70}deg`);
      particle.style.setProperty("--duration", `${9 + Math.random() * 8}s`);
      particle.style.setProperty("--delay", `${-Math.random() * 16}s`);
      moneyLayer.appendChild(particle);
    }
  }

});
