// The aloe in the activity chart: each click shows another fact in its speech bubble.
const button = document.querySelector<HTMLButtonElement>("[data-plant]");
const bubble = document.querySelector<HTMLElement>("[data-facts]");
const text = bubble?.querySelector<HTMLElement>("[data-fact]");

if (button && bubble && text) {
  let facts: string[] = [];
  try {
    facts = JSON.parse(bubble.dataset["facts"] ?? "[]") as string[];
  } catch {
    facts = [];
  }
  let index = Math.floor(Math.random() * Math.max(facts.length, 1));
  const show = (): void => {
    const fact = facts[index % facts.length];
    if (fact) text.textContent = fact;
  };
  show();
  const next = (): void => {
    index += 1;
    show();
  };
  button.addEventListener("click", next);
  bubble.querySelector("[data-next-fact]")?.addEventListener("click", next);
}

export {};
