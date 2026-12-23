// Rows and cards that act as one big link, without getting in the way of selecting their text.
// [data-row]: the text sits above the link's hit area (see .row-link in base.css), so clicks on
// the text are passed on to the [data-row-link] inside. Without JavaScript the link still works.
// Any link or <summary>: finishing a text selection on it doesn't open it.

function hasSelectionIn(element: Element): boolean {
  const selection = window.getSelection();
  return !!selection && !selection.isCollapsed && selection.getRangeAt(0).intersectsNode(element);
}

function rowLinkFor(event: MouseEvent): HTMLAnchorElement | null {
  const target = event.target;
  if (!(target instanceof Element) || target.closest("a, button, summary, input")) return null;
  const row = target.closest("[data-row]");
  if (!row || hasSelectionIn(row)) return null;
  return row.querySelector<HTMLAnchorElement>("[data-row-link]");
}

document.addEventListener("click", (event) => {
  const target = event.target;
  const control = target instanceof Element ? target.closest("main a, main summary, footer a") : null;
  // detail is 0 for the keyboard, which should always open the link.
  if (control && event.detail > 0 && hasSelectionIn(control)) {
    event.preventDefault();
    return;
  }
  const { ctrlKey, metaKey, shiftKey, altKey } = event;
  rowLinkFor(event)?.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey, altKey }),
  );
});

// Middle click opens a new tab, as it does on the link itself.
document.addEventListener("auxclick", (event) => {
  if (event.button !== 1) return;
  const link = rowLinkFor(event);
  if (link) window.open(link.href, "_blank", "noopener");
});
