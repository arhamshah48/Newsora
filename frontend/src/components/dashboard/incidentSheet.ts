/*
 * Incident details on phones and tablets: a sheet that slides up from the bottom of the screen, above the tab bar,
 * instead of a popup squeezed into the small map. It has the same small API as a MapLibre popup (setDOMContent,
 * on("close"), remove) so the map code can use either. One sheet element is shared and its content swapped, so
 * moving from one incident to the next doesn't replay the slide-in.
 */
export const SHEET_QUERY = "(max-width: 1023px)";
export const sheetMode = () => typeof window !== "undefined" && window.matchMedia(SHEET_QUERY).matches;

let host: HTMLDivElement | null = null;
let body: HTMLDivElement | null = null;
let owner: IncidentSheet | null = null;

function ensureHost() {
  if (host && document.body.contains(host)) return;
  host = document.createElement("div");
  host.className = "inc-sheet";
  host.setAttribute("role", "dialog");
  host.setAttribute("aria-label", "Incident details");
  host.hidden = true;

  // Drag the handle (or the coloured header) down to close.
  const handle = document.createElement("div");
  handle.className = "inc-sheet-handle";
  handle.setAttribute("aria-hidden", "true");
  const close = document.createElement("button");
  close.type = "button";
  close.className = "inc-sheet-close";
  close.setAttribute("aria-label", "Close details");
  close.textContent = "×";
  close.addEventListener("click", () => owner?.remove());
  body = document.createElement("div");
  body.className = "inc-sheet-body";
  host.append(handle, close, body);

  let startY: number | null = null;
  const sheet = host;
  sheet.addEventListener("pointerdown", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest(".inc-sheet-handle, .pop-head") && e.pointerType !== "mouse") startY = e.clientY;
  });
  sheet.addEventListener("pointermove", (e) => {
    if (startY === null) return;
    const dy = Math.max(0, e.clientY - startY);
    sheet.style.transform = `translateY(${dy}px)`;
  });
  const end = (e: PointerEvent) => {
    if (startY === null) return;
    const dy = e.clientY - startY;
    startY = null;
    sheet.style.transform = "";
    if (dy > 70) owner?.remove();
  };
  sheet.addEventListener("pointerup", end);
  sheet.addEventListener("pointercancel", end);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") owner?.remove(); });
  document.body.append(host);
}

/** Leaves room for the phone tab bar, whatever its height with the home indicator. */
function placeAboveNav() {
  const nav = document.querySelector<HTMLElement>('nav[aria-label="Primary"]');
  // The tab bar floats a little above the bottom edge, so sit above its top, not just its height.
  const h = nav && getComputedStyle(nav).display !== "none" ? window.innerHeight - nav.getBoundingClientRect().top : 0;
  host!.style.bottom = `${Math.round(h)}px`;
}

export class IncidentSheet {
  private listeners: (() => void)[] = [];

  constructor(content: HTMLElement) {
    ensureHost();
    const wasOpen = owner !== null && !host!.hidden;
    owner = this;
    placeAboveNav();
    body!.replaceChildren(content);
    body!.scrollTop = 0;
    host!.hidden = false;
    host!.classList.toggle("inc-sheet-enter", !wasOpen);
  }

  on(_event: "close", fn: () => void) { this.listeners.push(fn); return this; }

  setDOMContent(content: HTMLElement) {
    if (owner === this) body!.replaceChildren(content);
    return this;
  }

  remove() {
    if (owner === this) { owner = null; host!.hidden = true; }
    const fns = this.listeners;
    this.listeners = [];
    for (const fn of fns) fn();
    return this;
  }
}
