/* Highlights the menu link of the section currently on screen.
   Standalone: needs nothing else, works wherever it is loaded. */
(function () {
    "use strict";

    var links = Array.prototype.slice.call(document.querySelectorAll('nav li > a[href^="#"]'));
    var pairs = links
        .map(function (a) { return { link: a, section: document.getElementById(a.getAttribute("href").slice(1)) }; })
        .filter(function (p) { return p.section; });

    if (!pairs.length) return;

    function update() {
        var line = window.innerHeight * 0.35;          // a section counts once its top passes 35% of the screen
        var current = null;
        var bestTop = -Infinity;

        pairs.forEach(function (p) {
            var top = p.section.getBoundingClientRect().top;
            if (top <= line && top > bestTop) { bestTop = top; current = p; }
        });

        // scrolled to the very bottom: highlight the last section
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
            current = pairs[pairs.length - 1];
        }

        pairs.forEach(function (p) {
            var on = p === current;
            p.link.classList.toggle("is-active", on);
            if (on) p.link.setAttribute("aria-current", "true");
            else p.link.removeAttribute("aria-current");
        });
    }

    var ticking = false;
    window.addEventListener("scroll", function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () { update(); ticking = false; });
    }, { passive: true });
    window.addEventListener("resize", update);
    window.addEventListener("load", update);
    update();
})();
