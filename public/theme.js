// The light or dark theme, as the visitor chose it with the button in the footer. A plain script in the
// head, unlike the others, so that the page is painted in the right one from the start. Dark is the default.
const root = document.documentElement;
const COLORS = { dark: "#121212", light: "#f6f7f9" };

/** @param {"dark" | "light"} theme */
function apply(theme) {
  if (theme === "light") root.dataset.theme = "light";
  else delete root.dataset.theme;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLORS[theme]);
}

try {
  if (localStorage.getItem("theme") === "light") apply("light");
} catch {
  // Storage can be off. The page then stays dark.
}

document.addEventListener("click", (event) => {
  if (!(/** @type {Element} */ (event.target)).closest("[data-theme-toggle]")) return;
  const theme = root.dataset.theme === "light" ? "dark" : "light";
  apply(theme);
  try {
    localStorage.setItem("theme", theme);
  } catch {
    // It still changes for this page.
  }
});
