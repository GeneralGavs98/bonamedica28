const book = document.querySelector("[data-review-book]");

if (book) {
  const reviewLinks = Array.from(document.querySelectorAll("[data-review-index]"));
  const pages = reviewLinks.map((link) => link.getAttribute("href"));
  const coverView = book.querySelector(".book-cover-view");
  const openButton = book.querySelector("[data-book-open]");
  const coverImage = openButton.querySelector("img").getAttribute("src");
  const reader = book.querySelector(".book-reader");
  const stage = book.querySelector(".book-stage");
  const leftPage = book.querySelector('[data-page-position="left"]');
  const rightPage = book.querySelector('[data-page-position="right"]');
  const sheet = book.querySelector(".book-sheet");
  const sheetFront = book.querySelector(".book-sheet-front");
  const sheetBack = book.querySelector(".book-sheet-back");
  const counter = book.querySelector(".book-counter");
  const previous = book.querySelector("[data-book-prev]");
  const next = book.querySelector("[data-book-next]");
  const closeButton = book.querySelector("[data-book-close]");
  const jump = book.querySelector("[data-book-jump]");
  const narrowScreen = window.matchMedia("(max-width: 720px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let position = 0;
  let singlePage = narrowScreen.matches;
  let busy = false;
  let gesture;
  let ignoreClick = false;

  function pageStep() {
    return singlePage ? 1 : 2;
  }

  function pagePosition(index) {
    const limited = Math.max(0, Math.min(pages.length - 1, index));
    return Math.floor(limited / pageStep()) * pageStep();
  }

  function imageFor(source, alt = "") {
    const image = document.createElement("img");
    image.src = source;
    image.alt = alt;
    image.draggable = false;
    return image;
  }

  function renderPage(element, index) {
    element.replaceChildren();
    delete element.dataset.reviewPage;
    if (index >= pages.length) {
      element.disabled = true;
      element.removeAttribute("aria-label");
      return;
    }

    element.disabled = busy;
    element.dataset.reviewPage = String(index);
    element.setAttribute("aria-label", "Увеличить страницу " + (index + 1));
    element.append(imageFor(pages[index], "Страница " + (index + 1)));
  }

  function updateControls() {
    const first = position + 1;
    const last = Math.min(position + pageStep(), pages.length);
    counter.textContent = first === last
      ? "Страница " + first + " из " + pages.length
      : "Страницы " + first + "–" + last + " из " + pages.length;
    previous.disabled = busy || position === 0;
    next.disabled = busy || position + pageStep() >= pages.length;
    closeButton.disabled = busy;
    jump.disabled = busy;
    jump.value = String(first);
    leftPage.disabled = busy;
    rightPage.disabled = busy || position + 1 >= pages.length;
  }

  function renderSpread(leftIndex, rightIndex) {
    stage.classList.toggle("single-page", singlePage);
    renderPage(leftPage, leftIndex);
    rightPage.hidden = singlePage;
    if (!singlePage) renderPage(rightPage, rightIndex);
  }

  function syncLayout() {
    singlePage = narrowScreen.matches;
    position = pagePosition(position);
    renderSpread(position, position + 1);
    updateControls();
  }

  function setBusy(value) {
    busy = value;
    updateControls();
  }

  function animateSheet(animationClass, frontSource, backSource) {
    if (reducedMotion.matches) return Promise.resolve();
    sheetFront.replaceChildren(imageFor(frontSource));
    sheetBack.replaceChildren(...(backSource ? [imageFor(backSource)] : []));
    sheet.hidden = false;
    sheet.classList.add(animationClass);

    return new Promise((resolve) => {
      const finish = (event) => {
        if (event && event.target !== sheet) return;
        window.clearTimeout(timeout);
        sheet.removeEventListener("animationend", finish);
        sheet.classList.remove(animationClass);
        sheet.hidden = true;
        sheetFront.replaceChildren();
        sheetBack.replaceChildren();
        resolve();
      };
      sheet.addEventListener("animationend", finish);
      const timeout = window.setTimeout(finish, 850);
    });
  }

  async function openBook() {
    if (busy || !reader.hidden) return;
    position = 0;
    coverView.hidden = true;
    reader.hidden = false;
    setBusy(true);
    syncLayout();
    await animateSheet("sheet-opening", coverImage, singlePage ? undefined : pages[position]);
    syncLayout();
    setBusy(false);
    stage.focus({ preventScroll: true });
  }

  async function closeBook() {
    if (busy || reader.hidden) return;
    setBusy(true);
    await animateSheet("sheet-closing", coverImage, singlePage ? undefined : pages[position]);
    reader.hidden = true;
    coverView.hidden = false;
    setBusy(false);
    openButton.focus({ preventScroll: true });
  }

  async function goTo(index) {
    if (busy || reader.hidden) return;
    const destination = pagePosition(index);
    if (destination === position) {
      updateControls();
      return;
    }

    const forward = destination > position;
    const oldPosition = position;
    setBusy(true);
    if (singlePage) {
      renderSpread(destination, destination + 1);
      await animateSheet(forward ? "sheet-next" : "sheet-prev", pages[oldPosition]);
    } else if (forward) {
      renderSpread(oldPosition, destination + 1);
      await animateSheet("sheet-next", pages[oldPosition + 1], pages[destination]);
    } else {
      renderSpread(destination, oldPosition + 1);
      await animateSheet("sheet-prev", pages[oldPosition], pages[destination + 1]);
    }

    position = destination;
    syncLayout();
    setBusy(false);
  }

  openButton.addEventListener("click", openBook);
  closeButton.addEventListener("click", closeBook);
  previous.addEventListener("click", () => goTo(position - pageStep()));
  next.addEventListener("click", () => goTo(position + pageStep()));
  jump.addEventListener("change", () => {
    const requested = Number(jump.value);
    if (jump.value.trim() && Number.isInteger(requested)) goTo(requested - 1);
    else updateControls();
  });
  narrowScreen.addEventListener("change", () => {
    if (!busy) syncLayout();
  });

  stage.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(position + (event.key === "ArrowRight" ? pageStep() : -pageStep()));
    }
  });

  stage.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  stage.addEventListener("pointercancel", () => { gesture = undefined; });
  stage.addEventListener("pointerup", (event) => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    gesture = undefined;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.4) return;
    ignoreClick = true;
    window.setTimeout(() => { ignoreClick = false; }, 350);
    goTo(position + (dx < 0 ? pageStep() : -pageStep()));
  });
  stage.addEventListener("click", (event) => {
    if (!ignoreClick) return;
    event.preventDefault();
    event.stopPropagation();
    ignoreClick = false;
  }, true);

  const zoom = document.getElementById("review-zoom");
  const zoomTitle = zoom.querySelector("h2");
  const zoomImage = zoom.querySelector("img");
  const zoomViewport = zoom.querySelector(".zoom-viewport");
  const zoomIn = zoom.querySelector("[data-zoom-in]");
  const zoomOut = zoom.querySelector("[data-zoom-out]");
  const zoomReset = zoom.querySelector("[data-zoom-reset]");
  let zoomPercent = 100;
  let zoomFitWidth = 0;
  let zoomOpener;

  function setZoom(percent) {
    zoomPercent = Math.min(300, Math.max(100, percent));
    zoomImage.style.width = zoomFitWidth
      ? zoomFitWidth * zoomPercent / 100 + "px"
      : zoomPercent + "%";
    zoomReset.textContent = zoomPercent + "%";
    zoomOut.disabled = zoomPercent === 100;
    zoomIn.disabled = zoomPercent === 300;
  }

  function fitZoomImage() {
    if (!zoom.open || !zoomImage.naturalHeight) return;
    const aspectRatio = zoomImage.naturalWidth / zoomImage.naturalHeight;
    zoomFitWidth = Math.max(1, Math.min(zoomViewport.clientWidth - 12, (zoomViewport.clientHeight - 12) * aspectRatio));
    setZoom(zoomPercent);
  }

  function openZoom(index, opener) {
    if (zoom.open || !pages[index]) return;
    zoomOpener = opener;
    zoomTitle.textContent = "Страница " + (index + 1);
    zoomFitWidth = 0;
    zoomImage.src = pages[index];
    zoomImage.alt = "Увеличенная страница " + (index + 1);
    setZoom(100);
    zoom.showModal();
    fitZoomImage();
    zoomViewport.scrollTo(0, 0);
  }

  [leftPage, rightPage].forEach((page) => {
    page.addEventListener("click", () => {
      if (!busy) openZoom(Number(page.dataset.reviewPage), page);
    });
  });
  reviewLinks.forEach((link, index) => {
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openZoom(index, link);
    });
  });
  zoomIn.addEventListener("click", () => setZoom(zoomPercent + 50));
  zoomOut.addEventListener("click", () => setZoom(zoomPercent - 50));
  zoomReset.addEventListener("click", () => setZoom(100));
  zoomImage.addEventListener("load", fitZoomImage);
  window.addEventListener("resize", fitZoomImage);
  zoom.querySelector("[data-zoom-close]").addEventListener("click", () => zoom.close());
  zoom.addEventListener("close", () => zoomOpener?.focus({ preventScroll: true }));
  zoom.addEventListener("click", (event) => {
    if (event.target !== zoom) return;
    const rect = zoom.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) zoom.close();
  });

  syncLayout();
}
