// Rotates the intro lines from site.yaml in the Front's hero: a random order on each page
// load, fading to the next line every few seconds. It waits while the hero text is hovered
// or focused, stops for good on a click or tap, and never starts under reduced motion.
const HOLD_MS = 6000;
const FADE_MS = 400; // Matches the .intro-line transition in front.css.

function shuffle(items: readonly string[]): string[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j] as string, out[i] as string];
  }
  return out;
}

const line = document.querySelector<HTMLElement>("[data-intro]");
if (line) {
  const text = line.parentElement ?? line;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let lines: string[] = [];
  try {
    lines = shuffle(JSON.parse(line.dataset["intro"] ?? "[]") as string[]);
  } catch {
    // Keep the first line from the build.
  }
  if (lines[0]) line.textContent = lines[0];

  let index = 0;
  let stopped = lines.length < 2;
  const waiting = (): boolean =>
    reduced.matches || document.hidden || text.matches(":hover") || text.contains(document.activeElement);

  const timer = stopped
    ? undefined
    : window.setInterval(() => {
        if (waiting()) return;
        line.classList.add("fading");
        window.setTimeout(() => {
          // A click during the fade keeps the line that was clicked.
          if (!stopped) {
            index = (index + 1) % lines.length;
            line.textContent = lines[index] ?? "";
          }
          line.classList.remove("fading");
        }, FADE_MS);
      }, HOLD_MS);

  line.addEventListener("click", () => {
    stopped = true;
    window.clearInterval(timer);
  });
}

export {};
