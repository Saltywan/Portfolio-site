// Makes the public email clickable. The page's HTML only ever has the "[at]" form; the real
// address is put together here.

for (const span of document.querySelectorAll<HTMLElement>("[data-email]")) {
  const text = span.textContent.trim();
  const link = document.createElement("a");
  link.href = `mailto:${text.replace(/\s*\[at\]\s*/, "@").replace(/\s*\[dot\]\s*/g, ".")}`;
  link.textContent = text;
  link.draggable = false; // Lets the text be selected: see base.css.
  span.replaceChildren(link);
}

export {};
