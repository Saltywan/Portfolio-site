// Runs before first paint (loaded with <script is:inline src> in <head>).
// Sets t-light / t-dark on <html>: saved choice first, then the system setting.
(function () {
  var dark = false;
  try {
    var saved = localStorage.getItem("wan-theme");
    if (saved === "dark" || saved === "light") dark = saved === "dark";
    else dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch (e) {
    dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  var root = document.documentElement;
  root.classList.remove("t-light", "t-dark");
  root.classList.add(dark ? "t-dark" : "t-light", "js");
})();
