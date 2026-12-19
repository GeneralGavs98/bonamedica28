document.querySelectorAll("[data-profile]").forEach((button) => {
  const dialog = document.getElementById(button.dataset.profile);

  button.addEventListener("click", () => {
    dialog.showModal();
    dialog.scrollTop = 0;
  });
  dialog.querySelector("[data-close-profile]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) {
      dialog.close();
    }
  });
  dialog.addEventListener("close", () => button.focus({ preventScroll: true }));
});

document.querySelectorAll("[data-carousel]").forEach((carousel) => {
  const track = carousel.querySelector(".carousel-track");
  const cards = Array.from(track.querySelectorAll(".doctor"));
  const previous = carousel.querySelector("[data-previous]");
  const next = carousel.querySelector("[data-next]");
  const progress = carousel.querySelector(".carousel-progress");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function maxScroll() {
    return Math.max(0, track.scrollWidth - track.clientWidth);
  }

  function updateControls() {
    const limit = maxScroll();
    const position = Math.max(0, Math.min(track.scrollLeft, limit));
    previous.disabled = position <= 1;
    next.disabled = limit - position <= 1;
    progress.disabled = limit <= 1;
    const percent = limit ? position / limit * 100 : 0;
    progress.value = String(Math.round(percent));
    progress.style.setProperty("--progress", percent + "%");
  }

  function move(direction) {
    const limit = maxScroll();
    const first = cards[0].offsetLeft;
    const positions = cards.map((card) => Math.min(card.offsetLeft - first, limit));
    const offset = track.scrollLeft;
    const candidates = positions.filter((position) => direction > 0 ? position > offset + 2 : position < offset - 2);
    const destination = direction > 0 ? (candidates[0] ?? limit) : (candidates.at(-1) ?? 0);
    track.scrollTo({ left: destination, behavior: reducedMotion.matches ? "auto" : "smooth" });
  }

  previous.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  progress.addEventListener("input", () => {
    track.scrollLeft = maxScroll() * Number(progress.value) / 100;
  });
  track.addEventListener("scroll", updateControls, { passive: true });
  track.addEventListener("keydown", (event) => {
    if (event.target !== track) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      move(event.key === "ArrowRight" ? 1 : -1);
    }
  });
  if ("ResizeObserver" in window) {
    new ResizeObserver(updateControls).observe(track);
  } else {
    window.addEventListener("resize", updateControls);
  }
  updateControls();
});
