/**
 * The sections of an open plan, beside it on a wide screen. A click goes to a section, and the
 * one on the screen is marked. The style sheet hides it where there is no room.
 */
export function planOutline(label, cards) {
  const nav = document.createElement("nav");
  nav.className = "plan-outline";
  nav.setAttribute("aria-label", label);
  const list = document.createElement("ol");
  nav.append(list);
  const entries = cards.map((card) => {
    const heading = card.querySelector("h3");
    heading.tabIndex = -1;
    const item = document.createElement("li");
    const control = document.createElement("button");
    control.type = "button";
    const time = document.createElement("span");
    time.className = "outline-time";
    control.append(time, heading.textContent);
    item.append(control);
    list.append(item);
    const entry = { card, control, time };
    control.addEventListener("click", () => {
      const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      heading.focus({ preventScroll: true });
      card.scrollIntoView({ behavior: isCalm ? "auto" : "smooth", block: "start" });
      // The last sections can't reach the top of the screen, so the choice counts until the reader scrolls.
      chosen = entry;
      lastScroll = performance.now();
      mark(entry);
    });
    return entry;
  });

  let chosen;
  let lastScroll = 0;
  function mark(current) {
    for (const entry of entries) {
      if (entry === current) entry.control.setAttribute("aria-current", "true");
      else entry.control.removeAttribute("aria-current");
    }
  }
  function follow() {
    if (!nav.isConnected) {
      // The plan was drawn again, with an outline of its own.
      removeEventListener("scroll", follow);
      return;
    }
    // Scrolling that goes on without a pause still belongs to the click.
    const now = performance.now();
    if (now - lastScroll > 400) chosen = undefined;
    lastScroll = now;
    if (chosen) return;
    const isEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const passed = entries.filter(({ card }) => card.getBoundingClientRect().top <= innerHeight * 0.3);
    mark(isEnd ? entries.at(-1) : passed.at(-1));
  }
  addEventListener("scroll", follow, { passive: true });
  return {
    nav,
    follow,
    /** Writes when each section begins before its name, or nothing. The times come in the order of the sections. */
    showTimes(times) {
      entries.forEach(({ time }, index) => { time.textContent = times[index] ? `${times[index]} ` : ""; });
    },
  };
}
