// Clicking the public email copies it. The real address is never written into the page, only to the
// clipboard: bots that run JavaScript read the finished page too.

const COPIED_MS = 1500;

for (const span of document.querySelectorAll<HTMLElement>("[data-email]")) {
  const text = span.textContent.trim();
  const button = document.createElement("button");
  button.type = "button";
  button.title = "Copy email address";
  button.textContent = text;
  const status = document.createElement("span");
  status.className = "sr-only";
  status.role = "status";
  span.replaceChildren(button, status);

  let timer: number | undefined;
  const say = (shown: string, announced: string) => {
    button.textContent = shown;
    status.textContent = announced;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      button.textContent = text;
      status.textContent = "";
    }, COPIED_MS);
  };
  button.addEventListener("click", async () => {
    const address = text.replace(/\s*\[at\]\s*/, "@").replace(/\s*\[dot\]\s*/g, ".");
    try {
      await navigator.clipboard.writeText(address); // There is no clipboard on plain http.
      say("Copied", "Email address copied");
    } catch {
      say("Couldn't copy", "Copying failed. Select the address and copy it by hand.");
    }
  });
}

export {};
