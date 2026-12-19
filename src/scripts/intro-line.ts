// Picks one of the intro lines from site.yaml at random on each visit.
const line = document.querySelector<HTMLElement>("[data-intro]");
if (line) {
  try {
    const lines = JSON.parse(line.dataset["intro"] ?? "[]") as string[];
    const pick = lines[Math.floor(Math.random() * lines.length)];
    if (pick) line.textContent = pick;
  } catch {
    // Keep the first line from the build.
  }
}

export {};
