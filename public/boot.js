// Starts the app after the prerendered page has painted, so the first paint never waits for Angular.
// scripts/postbuild.mjs puts `<script src="boot.js" data-main="main-<hash>.js" defer>` in every page
// in place of the module script the build writes.
(function () {
  var main = document.currentScript.getAttribute("data-main");
  requestAnimationFrame(function () {
    setTimeout(function () {
      import("./" + main);
    }, 0);
  });
})();
