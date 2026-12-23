// Flags "[square bracket]" placeholder text left in built pages.
// Fails with --strict, which `bun run check:placeholders` passes; without it, only warns.
import { Glob } from "bun";

const strict = process.argv.includes("--strict");
// The email is written with [at] and [dot] on purpose, and code uses brackets of its own.
const PLACEHOLDER = /\[(?!(?:at|dot)\])[A-Za-z][^\]\n]{1,60}\]/g;
const found: string[] = [];

for await (const file of new Glob("**/*.html").scan("dist")) {
  let text = "";
  let inCode = 0;
  const rewriter = new HTMLRewriter()
    .on("script, style", { element: (el) => void el.remove() })
    .on("pre, code", {
      element(el) {
        inCode++;
        el.onEndTag(() => void inCode--);
      },
    })
    .on("*", { text: (chunk) => void (text += inCode ? "" : chunk.text) });
  await rewriter.transform(new Response(Bun.file(`dist/${file}`))).text();
  const hits = new Set(text.match(PLACEHOLDER) ?? []);
  if (hits.size) found.push(`${file}: ${[...hits].join(", ")}`);
}

if (found.length) {
  (strict ? console.error : console.warn)(found.join("\n"));
  console.log(
    `check-placeholders: ${found.length} page(s) with placeholders${strict ? "" : " (warning until launch)"}`,
  );
  if (strict) process.exit(1);
} else {
  console.log("check-placeholders: none");
}
