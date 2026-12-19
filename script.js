
// =========================================
// SANGRAM — WEBSITE INTERACTIONS
// =========================================

document.addEventListener("DOMContentLoaded", () => {

  // Start page entrance animations
  document.documentElement.classList.add("loaded");


  // =======================================
  // 1. COMMITTEE DOORS
  // =======================================

  const roomCards = document.querySelectorAll(".room-card");

  roomCards.forEach((card) => {

    card.setAttribute("tabindex", "0");

    const heading = card.querySelector("h3");

    card.setAttribute(
      "aria-label",
      (heading?.textContent.trim() || "Committee") +
      " — tap or press Enter to reveal emblem"
    );

    // Mobile tap to open and close doors
    card.addEventListener("click", () => {

      if (window.matchMedia("(hover: none)").matches) {

        const wasOpen = card.classList.contains("door-open");

        roomCards.forEach((other) => {
          other.classList.remove("door-open");
        });

        if (!wasOpen) {
          card.classList.add("door-open");
        }

      }

    });

    // Keyboard interaction
    card.addEventListener("keydown", (event) => {

      if (event.key === "Enter" || event.key === " ") {

        event.preventDefault();

        const wasOpen = card.classList.contains("door-open");

        roomCards.forEach((other) => {
          other.classList.remove("door-open");
        });

        if (!wasOpen) {
          card.classList.add("door-open");
        }

      }

      if (event.key === "Escape") {
        card.classList.remove("door-open");
      }

    });

  });


  // =======================================
  // 2. SCROLL REVEAL ANIMATIONS
  // =======================================

  const revealElements = document.querySelectorAll(".reveal");

  if ("IntersectionObserver" in window) {

    document.documentElement.classList.add("js-motion");

    const revealObserver = new IntersectionObserver(
      (entries) => {

        entries.forEach((entry) => {

          if (entry.isIntersecting) {

            entry.target.classList.add("is-visible");

            // Stop observing after the element appears
            revealObserver.unobserve(entry.target);

          }

        });

      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -35px 0px"
      }
    );

    revealElements.forEach((element) => {
      revealObserver.observe(element);
    });

  } else {

    // Fallback for older browsers
    revealElements.forEach((element) => {
      element.classList.add("is-visible");
    });

  }


  // =======================================
  // 3. FLYING NOTES AND COINS
  // =======================================

  const moneyLayer = document.querySelector(".money-effects");

  if (
    moneyLayer &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {

    const isMobile = window.matchMedia("(max-width: 700px)").matches;

    const noteCount = isMobile ? 7 : 13;
    const coinCount = isMobile ? 7 : 13;

    // Create floating currency notes
    for (let i = 0; i < noteCount; i++) {

      const note = document.createElement("span");

      note.className = "money-note";

      note.style.setProperty(
        "--x",
        `${Math.random() * 92 + 2}%`
      );

      note.style.setProperty(
        "--drift",
        `${Math.random() * 160 - 80}px`
      );

      note.style.setProperty(
        "--tilt",
        `${Math.random() * 70 - 35}deg`
      );

      note.style.setProperty(
        "--duration",
        `${8 + Math.random() * 8}s`
      );

      note.style.setProperty(
        "--delay",
        `${-Math.random() * 15}s`
      );

      moneyLayer.appendChild(note);

    }


    // Create floating coins
    for (let i = 0; i < coinCount; i++) {

      const coin = document.createElement("span");

      coin.className = "money-coin";

      coin.textContent = "₹";

      coin.style.setProperty(
        "--x",
        `${Math.random() * 92 + 2}%`
      );

      coin.style.setProperty(
        "--drift",
        `${Math.random() * 160 - 80}px`
      );

      coin.style.setProperty(
        "--duration",
        `${7 + Math.random() * 8}s`
      );

      coin.style.setProperty(
        "--delay",
        `${-Math.random() * 15}s`
      );

      moneyLayer.appendChild(coin);

    }

  }


  // =======================================
  // 4. SANGRAM COUNTDOWN TIMER
  // Event starts: 09 January 2027, 00:00 IST
  // Event ends:   11 January 2027, 00:00 IST
  // =======================================

  const daysElement = document.getElementById("days");
  const hoursElement = document.getElementById("hours");
  const minutesElement = document.getElementById("minutes");
  const secondsElement = document.getElementById("seconds");
  const statusElement = document.getElementById("countdown-status");

  const countdownSection = document.getElementById("countdown");

  if (
    daysElement &&
    hoursElement &&
    minutesElement &&
    secondsElement &&
    statusElement &&
    countdownSection
  ) {

    // Indian Standard Time (+05:30)
    const eventStart = new Date(
      "2027-01-09T00:00:00+05:30"
    ).getTime();

    const eventEnd = new Date(
      "2027-01-11T00:00:00+05:30"
    ).getTime();


    function updateCountdown() {

      const now = Date.now();

      // Before the event
      if (now < eventStart) {

        const difference = eventStart - now;

        const days = Math.floor(
          difference / (1000 * 60 * 60 * 24)
        );

        const hours = Math.floor(
          (difference / (1000 * 60 * 60)) % 24
        );

        const minutes = Math.floor(
          (difference / (1000 * 60)) % 60
        );

        const seconds = Math.floor(
          (difference / 1000) % 60
        );

        daysElement.textContent = String(days).padStart(2, "0");
        hoursElement.textContent = String(hours).padStart(2, "0");
        minutesElement.textContent = String(minutes).padStart(2, "0");
        secondsElement.textContent = String(seconds).padStart(2, "0");

        statusElement.textContent =
          "UNTIL THE BATTLE BEGINS · 09 JANUARY 2027";

      }

      // During the event
      else if (now >= eventStart && now < eventEnd) {

        daysElement.textContent = "00";
        hoursElement.textContent = "00";
        minutesElement.textContent = "00";
        secondsElement.textContent = "00";

        statusElement.textContent =
          "THE BATTLE IS LIVE · SANGRAM 2027";

      }

      // After the event
      else {

        daysElement.textContent = "00";
        hoursElement.textContent = "00";
        minutesElement.textContent = "00";
        secondsElement.textContent = "00";

        statusElement.textContent =
          "THE BATTLE HAS ENDED · THANK YOU FOR BEING PART OF SANGRAM";

      }

    }

    // Update immediately and then every second
    updateCountdown();

    setInterval(updateCountdown, 1000);

  }

});


// =========================================
// 5. ADDITIVE NAVIGATION AND ACCESSIBILITY
// Original committee doors, scroll reveal, flying currency,
// logo/hero entrances and countdown code remain intact above.
// =========================================

document.addEventListener("DOMContentLoaded", () => {
  const navigation = document.getElementById("section-navigation");
  const menuToggle = document.querySelector(".menu-toggle");
  const masthead = document.querySelector(".masthead");

  if (!navigation || !menuToggle || !masthead) return;

  // The menu is visible without JavaScript. Enhance only after wiring controls.
  const mobile = window.matchMedia("(max-width: 860px)");
  const links = Array.from(navigation.querySelectorAll('a[href^="#"]'));
  const sections = links.map((link) => ({
    link,
    section: document.getElementById(link.hash.slice(1))
  })).filter((item) => item.section);

  function setMenu(open) {
    navigation.classList.toggle("is-open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
  }

  menuToggle.addEventListener("click", () => {
    setMenu(menuToggle.getAttribute("aria-expanded") !== "true");
  });

  navigation.addEventListener("click", (event) => {
    if (mobile.matches && event.target.closest("a")) setMenu(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      menuToggle.focus();
    }
  });

  if (mobile.addEventListener) {
    mobile.addEventListener("change", () => setMenu(false));
  } else if (mobile.addListener) {
    mobile.addListener(() => setMenu(false));
  }

  menuToggle.hidden = false;
  document.documentElement.classList.add("nav-enhanced");

  // Highlight the section currently visible, without modifying URL history.
  let pending = false;
  function updateActiveSection() {
    pending = false;
    const offset = masthead.getBoundingClientRect().height + 45;
    let active = null;
    for (const item of sections) {
      if (item.section.getBoundingClientRect().top <= offset &&
          (!active || item.section.getBoundingClientRect().top > active.section.getBoundingClientRect().top)) {
        active = item;
      }
    }
    for (const item of sections) {
      if (item === active) item.link.setAttribute("aria-current", "location");
      else item.link.removeAttribute("aria-current");
    }
  }

  window.addEventListener("scroll", () => {
    if (!pending) {
      pending = true;
      requestAnimationFrame(updateActiveSection);
    }
  }, { passive: true });
  window.addEventListener("resize", updateActiveSection);
  updateActiveSection();

  // Keyboard focus and direct anchor navigation must reveal their destination.
  // This is a fallback, not a replacement for the original scroll observer.
  function revealAncestors(element) {
    while (element && element !== document.body) {
      if (element.classList && element.classList.contains("reveal")) {
        element.classList.add("is-visible");
      }
      element = element.parentElement;
    }
  }

  document.addEventListener("focusin", (event) => revealAncestors(event.target));
  document.addEventListener("click", (event) => {
    const anchor = event.target.closest('a[href^="#"]');
    if (anchor) revealAncestors(document.getElementById(anchor.hash.slice(1)));
  });

  // Respect direct links such as /#committees and /#faq.
  if (window.location.hash) {
    try {
      revealAncestors(document.getElementById(decodeURIComponent(window.location.hash.slice(1))));
    } catch {
      // Invalid URL fragments do not affect existing interactions.
    }
  }
});
