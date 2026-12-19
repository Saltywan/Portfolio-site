// Long posts: a "#" link on every section heading, and the Contents list marks the
// section being read. The links are added here because Markdown is rendered without plugins.

const headings = [...document.querySelectorAll<HTMLHeadingElement>(".prose h2[id]")];

for (const heading of headings) {
  const link = document.createElement("a");
  link.className = "hlink";
  link.href = `#${heading.id}`;
  link.textContent = "#";
  link.setAttribute("aria-label", `Link to section: ${heading.textContent ?? ""}`);
  heading.append(link);
}

const tocLinks = [...document.querySelectorAll<HTMLAnchorElement>("[data-toc-link]")];
if (tocLinks.length > 0 && headings.length > 0) {
  let current = "";
  const spy = (): void => {
    let next = headings[0]?.id ?? "";
    for (const heading of headings) if (heading.getBoundingClientRect().top < 140) next = heading.id;
    if (next === current) return;
    current = next;
    for (const link of tocLinks) {
      link.setAttribute("aria-current", String(link.hash === `#${current}`));
    }
  };
  document.addEventListener("scroll", spy, { passive: true });
  spy();
}

export {};
