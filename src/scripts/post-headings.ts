// Posts: a "#" link on every section heading, added here because Markdown is rendered
// without plugins. The Contents list and section rail are marked by section-spy.ts.

const headings = [...document.querySelectorAll<HTMLHeadingElement>(".prose h2[id]")];

for (const heading of headings) {
  const link = document.createElement("a");
  link.className = "hlink";
  link.href = `#${heading.id}`;
  link.textContent = "#";
  link.setAttribute("aria-label", `Link to section: ${heading.textContent ?? ""}`);
  heading.append(link);
}

export {};
