// Theme toggle. theme-init.js already set t-light / t-dark before paint; this flips it
// and saves the choice (localStorage holds the theme only, docs/CODING.md §5).

const root = document.documentElement;

function isDark(): boolean {
  return root.classList.contains("t-dark");
}

function label(): void {
  const text = isDark() ? "Switch to light mode" : "Switch to dark mode";
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]")) {
    button.setAttribute("aria-label", text);
  }
}

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-theme-toggle]")) {
  button.addEventListener("click", () => {
    const dark = !isDark();
    root.classList.toggle("t-dark", dark);
    root.classList.toggle("t-light", !dark);
    try {
      localStorage.setItem("wan-theme", dark ? "dark" : "light");
    } catch {
      // Storage blocked: the choice lasts for this page only.
    }
    label();
  });
}
label();

export {};
