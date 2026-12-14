// Applies the stored theme before the first paint (an external file, so the CSP needs no inline script).
(function () {
  var choice = null;
  try {
    choice = localStorage.getItem("wl-theme");
  } catch (e) {
    choice = null;
  }
  var dark =
    choice === "dark" ||
    (choice !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  if (location.pathname === "/en" || location.pathname.indexOf("/en/") === 0) {
    document.documentElement.lang = "en";
  }
})();
