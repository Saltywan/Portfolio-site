// Code blocks and tables that scroll sideways can be focused, so the arrow keys can scroll them.

const watcher = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    if (target.scrollWidth > target.clientWidth) target.setAttribute("tabindex", "0");
    else target.removeAttribute("tabindex");
  }
});

for (const block of document.querySelectorAll(".prose pre, .prose table")) watcher.observe(block);

export {};
