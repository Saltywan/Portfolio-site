// Reopens a Work or Research row on Home: from a back link (/#work-<note>, /#research-<entry>),
// or as it was left when the reader uses the browser's Back button.
const rows = [...document.querySelectorAll<HTMLDetailsElement>("details.experience[id]")];

function openTarget(): void {
  const row = rows.find((el) => el.id === location.hash.slice(1));
  if (!row) return;
  row.open = true;
  row.querySelector("summary")?.scrollIntoView();
}

const left = (history.state as { workRow?: string } | null)?.workRow;
if (left === undefined) openTarget();
else for (const row of rows) row.open = row.id === left;
window.addEventListener("hashchange", openTarget);

for (const row of rows) {
  row.addEventListener("toggle", () => {
    const open = rows.find((el) => el.open);
    history.replaceState({ ...history.state, workRow: open?.id ?? "" }, "");
  });
}

export {};
