// Code blocks in reading pages get a Copy button that shows "Copied" for 1.5s and
// announces it in a polite live region.

const status = document.querySelector<HTMLElement>("[data-copy-status]");
const COPIED_MS = 1500;

for (const pre of document.querySelectorAll<HTMLPreElement>(".prose pre")) {
  const box = document.createElement("div");
  box.className = "codebox";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy";
  button.textContent = "Copy";
  pre.replaceWith(box);
  box.append(button, pre);

  let timer: number | undefined;
  button.addEventListener("click", async () => {
    const code = pre.querySelector("code")?.textContent ?? pre.textContent ?? "";
    const say = (shown: string, announced: string) => {
      button.textContent = shown;
      if (status) status.textContent = announced;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        button.textContent = "Copy";
        if (status) status.textContent = "";
      }, COPIED_MS);
    };
    try {
      await navigator.clipboard.writeText(code); // There is no clipboard on plain http.
      say("Copied", "Code copied to the clipboard");
    } catch {
      say("Couldn't copy", "Copying failed. Select the code and copy it by hand.");
    }
  });
}

export {};
