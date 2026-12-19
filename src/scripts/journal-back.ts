// Posts and notes: the "← Journal" links name the saved Journal filter ("← Journal · Posts, Work").

import { journalBackLabel, parseJournalFilter } from "../lib/journal";

try {
  const state = parseJournalFilter(JSON.parse(sessionStorage.getItem("wan-jr") ?? "null"));
  const label = journalBackLabel(state);
  for (const link of document.querySelectorAll<HTMLElement>("[data-journal-back]")) link.textContent = label;
} catch {
  // Storage blocked or bad JSON: keep the plain label.
}
