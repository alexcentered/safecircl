/** Shared helpers for accessible hamburger / drawer menus. */

export function getFocusable(container) {
  if (!container) return [];
  return [...container.querySelectorAll("a[href], button:not([disabled]), [tabindex]:not([tabindex='-1'])")].filter(
    (el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true",
  );
}

export function trapFocusKeydown(event, container) {
  if (event.key !== "Tab" || !container) return;
  const items = getFocusable(container);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
