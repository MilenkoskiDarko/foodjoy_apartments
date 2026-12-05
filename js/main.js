/* Foodjoy Apartments: one small script, no dependencies.
   Motion is only switched on when <html> has .js (set in <head>) and the visitor
   has not asked for reduced motion. Without either, the page is complete and still. */
(function () {
    "use strict";

    var root = document.documentElement;
    var motionStates = root.classList.contains("js");
    if (motionStates) root.classList.add("motion-ready");   // tells the safety net in <head> that the script arrived

    var $ = function (sel, scope) { return (scope || document).querySelector(sel); };
    var $$ = function (sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); };
    var clamp = function (v, min, max) { return Math.min(max, Math.max(min, v)); };

    var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    var desktopQuery = window.matchMedia("(min-width: 64rem)");
    var motionOK = function () { return !reduceQuery.matches; };
    var canAnimate = typeof Element.prototype.animate === "function";
    var hasIO = "IntersectionObserver" in window;
    var EASE_UI = "cubic-bezier(0.23, 1, 0.32, 1)";
    var EASE_DRAWER = "cubic-bezier(0.32, 0.72, 0, 1)";

    var onMediaChange = function (query, fn) {
        if (query.addEventListener) query.addEventListener("change", fn); else query.addListener(fn);
    };

    /* Text the script writes, in the page's language (index.html is English, mk.html Macedonian) */
    var LANG = (root.lang || "en").slice(0, 2) === "mk" ? "mk" : "en";
    var T = {
        en: {
            menu: "Menu", close: "Close",
            night: "night", nights: "nights",
            sending: "Sending", send: "Send request",
            required: {
                name: "Enter your name.",
                email: "Enter your email so we can reply.",
                apartment: "Choose an apartment.",
                guests: "Enter the number of guests.",
                checkin: "Choose a check-in date.",
                checkout: "Choose a check-out date."
            },
            requiredOther: "This field is required.",
            emailFormat: "Enter an email address like name@example.com.",
            guestsMax: function (n) { return "This apartment sleeps up to " + n + " guests."; },
            guestsMin: "Enter at least 1 guest.",
            checkoutAfter: "Check-out must be after check-in.",
            fromToday: "Choose a date from today onwards.",
            doneTitle: "Request sent",
            doneBefore: "Thank you. We’ll reply to ",
            doneAfter: " to confirm availability for your dates.",
            failed: "Your request didn’t go through. Check your connection and try again."
        },
        mk: {
            menu: "Мени", close: "Затвори",
            night: "ноќевање", nights: "ноќевања",
            sending: "Се испраќа", send: "Испратете барање",
            required: {
                name: "Внесете го вашето име.",
                email: "Внесете е-пошта за да можеме да ви одговориме.",
                apartment: "Изберете апартман.",
                guests: "Внесете број на гости.",
                checkin: "Изберете датум на пристигнување.",
                checkout: "Изберете датум на заминување."
            },
            requiredOther: "Ова поле е задолжително.",
            emailFormat: "Внесете адреса на е-пошта, на пример name@example.com.",
            guestsMax: function (n) { return "Овој апартман прима најмногу " + n + " гости."; },
            guestsMin: "Внесете најмалку 1 гостин.",
            checkoutAfter: "Заминувањето мора да биде по пристигнувањето.",
            fromToday: "Изберете датум од денес наваму.",
            doneTitle: "Барањето е испратено",
            doneBefore: "Ви благодариме. Ќе ви одговориме на ",
            doneAfter: " за да ја потврдиме достапноста за вашите датуми.",
            failed: "Барањето не беше испратено. Проверете ја интернет врската и обидете се повторно."
        }
    }[LANG];

    // 1.3 in English, 1,3 in Macedonian
    var formatNumber = function (v, decimals) {
        var out = v.toFixed(decimals);
        return LANG === "mk" ? out.replace(".", ",") : out;
    };

    var header = $("[data-header]");
    var nav = $("[data-nav]");
    var menuBtn = $("[data-menu-btn]");
    var bar = $("[data-mobile-cta]");

    /* =====================================================================
       Scroll reveals (animation-on-scroll + staggered-word-reveal)
       ===================================================================== */

    // Each heading word gets its own span; the sentence stays whole for screen readers.
    function splitWords(el) {
        var text = el.textContent.replace(/\s+/g, " ").trim();
        var frag = document.createDocumentFragment();
        var spoken = document.createElement("span");
        spoken.className = "visually-hidden";
        spoken.textContent = text;
        frag.appendChild(spoken);
        text.split(" ").forEach(function (word, i, words) {
            var span = document.createElement("span");
            span.className = "word-reveal__word";
            span.setAttribute("aria-hidden", "true");
            span.style.setProperty("--word-index", i);
            span.textContent = word;
            frag.appendChild(span);
            if (i < words.length - 1) frag.appendChild(document.createTextNode(" "));
        });
        el.textContent = "";
        el.appendChild(frag);
        el.classList.add("is-ready");
    }

    var revealTargets = [];

    function reveal(el) {
        if (el._revealed) return;
        el._revealed = true;
        el.classList.add("animate", "is-visible");
        if (el.hasAttribute("data-walk")) countWalk(el);
    }

    if (motionStates) {
        $$("[data-word-reveal]").forEach(splitWords);
        revealTargets = $$(".animate-on-scroll, [data-word-reveal]");
        if (hasIO) {
            // A clip-path curtain starts fully closed, and the observer measures the clipped box,
            // so curtained elements are watched through their parent instead.
            var watched = new Map();
            var revealObserver = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (!entry.isIntersecting) return;
                    watched.get(entry.target).forEach(reveal);
                    revealObserver.unobserve(entry.target);
                });
            }, { threshold: 0.2, rootMargin: "0px 0px -10% 0px" });
            revealTargets.forEach(function (el) {
                var key = el.classList.contains("reveal-unveil") ? el.parentElement : el;
                if (!watched.has(key)) { watched.set(key, []); revealObserver.observe(key); }
                watched.get(key).push(el);
            });
        } else {
            revealTargets.forEach(reveal);
        }
    }

    // At the very bottom of the page the trigger line can't be crossed: show what's left.
    function flushAtBottom(y) {
        if (!revealTargets.length) return;
        if (y + window.innerHeight < root.scrollHeight - 4) return;
        revealTargets.forEach(function (el) {
            if (!el._revealed && el.getBoundingClientRect().top < window.innerHeight) reveal(el);
        });
    }

    /* The walk: numbers count up as the road reaches each stop */
    function countWalk(line) {
        if (!motionOK()) return;
        $$("[data-count]", line).forEach(function (el) {
            var target = parseFloat(el.getAttribute("data-count"));
            if (!target) return;
            var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
            var at = parseFloat(el.closest("li").style.getPropertyValue("--at")) || 0;
            var delay = at * 1150;
            var duration = 900;
            var start = 0;
            el.style.minWidth = el.getBoundingClientRect().width + "px";   // the final width, so nothing beside it moves
            el.textContent = formatNumber(0, decimals);
            requestAnimationFrame(function tick(now) {
                if (!start) start = now;
                var t = clamp((now - start - delay) / duration, 0, 1);
                var eased = 1 - Math.pow(1 - t, 4);
                el.textContent = formatNumber(target * eased, decimals);
                if (t < 1) { requestAnimationFrame(tick); return; }
                el.textContent = formatNumber(target, decimals);
                el.style.minWidth = "";
            });
        });
    }

    /* =====================================================================
       Header: always visible, with a line showing how far down the page you are
       ===================================================================== */

    var progress = $("[data-progress]");

    function updateHeader(y) {
        var max = root.scrollHeight - window.innerHeight;
        progress.style.transform = "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0).toFixed(4) + ")";
    }

    /* =====================================================================
       Navigation: active section pill + phone menu
       ===================================================================== */

    var navList = $("[data-nav-list]");
    var navLinks = $$("a", navList);
    var linkForSection = {};
    navLinks.forEach(function (a, i) { linkForSection[a.getAttribute("href").slice(1)] = i; });

    // A copy of the list in the active colours, clipped to the current link.
    // Moving the clip slides a single pill from link to link.
    var pill = navList.cloneNode(true);
    pill.removeAttribute("data-nav-list");
    pill.classList.add("nav__list--active");
    pill.setAttribute("aria-hidden", "true");
    pill.inert = true;
    $$("a", pill).forEach(function (a) { a.tabIndex = -1; });
    navList.parentNode.appendChild(pill);
    var pillLinks = $$("a", pill);
    var activeIndex = -1;

    function placePill(instant) {
        if (activeIndex < 0) { pill.classList.remove("is-on"); return; }
        var a = pillLinks[activeIndex];
        var top = a.offsetTop;
        var left = a.offsetLeft;
        var right = pill.clientWidth - left - a.offsetWidth;
        var bottom = pill.clientHeight - top - a.offsetHeight;
        var clip = "inset(" + top + "px " + right + "px " + bottom + "px " + left + "px round 999px)";
        if (instant || !pill.classList.contains("is-on")) {
            // first appearance or a resize: place without travelling, then fade in
            pill.style.transition = "none";
            pill.style.clipPath = clip;
            void pill.offsetWidth;
            pill.style.transition = "";
        } else {
            pill.style.clipPath = clip;
        }
        pill.classList.add("is-on");
    }

    function setActive(i) {
        if (i === activeIndex) return;
        activeIndex = i;
        navLinks.forEach(function (a, j) {
            if (j === i) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        });
        placePill(false);
    }

    var currentSection = "";
    var sectionName = function (el) { return el.id || el.getAttribute("data-nav-section") || ""; };

    if (hasIO) {
        var inBand = null;
        var bandObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) inBand = entry.target;
                else if (inBand === entry.target) inBand = null;
            });
            if (inBand) currentSection = sectionName(inBand);
            setActive(inBand && currentSection in linkForSection ? linkForSection[currentSection] : -1);
        }, { rootMargin: "-40% 0px -55% 0px" });
        $$("main > section").forEach(function (s) { bandObserver.observe(s); });
    }

    /* Language switch: open the other version at the section you're reading */
    $$("[data-lang-link]").forEach(function (a) {
        var base = a.getAttribute("href").split("#")[0];
        var aim = function () {
            a.setAttribute("href", base + (currentSection && currentSection !== "home" ? "#" + currentSection : ""));
        };
        a.addEventListener("pointerdown", aim);
        a.addEventListener("focus", aim);
        a.addEventListener("click", aim);
    });

    /* Phone menu */
    var menuLabel = $(".menu-btn__label", menuBtn);
    var behindMenu = [$("main"), $(".footer"), bar];

    function menuIsOpen() { return nav.classList.contains("is-open"); }

    function setMenu(open) {
        if (open === menuIsOpen()) return;
        nav.classList.toggle("is-open", open);
        menuBtn.setAttribute("aria-expanded", String(open));
        menuLabel.textContent = open ? T.close : T.menu;
        document.body.classList.toggle("is-locked", open);
        behindMenu.forEach(function (el) { if (el) el.inert = open; });
        updateBar();
    }

    menuBtn.addEventListener("click", function () { setMenu(!menuIsOpen()); });
    $$("a", nav).forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && menuIsOpen()) { setMenu(false); menuBtn.focus(); }
    });
    document.addEventListener("pointerdown", function (e) {
        if (menuIsOpen() && !nav.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
    });
    onMediaChange(desktopQuery, function () { setMenu(false); placePill(true); });

    /* =====================================================================
       Parallax: the hero photo, the bakery stamp and the garden photo
       ===================================================================== */

    var parallax = $$("[data-parallax]").map(function (el) {
        return { el: el, kind: el.getAttribute("data-parallax"), inView: !hasIO };
    });
    if (hasIO) {
        var parallaxObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                parallax.forEach(function (p) { if (p.el === entry.target) p.inView = entry.isIntersecting; });
            });
            updateParallax();
        });
        parallax.forEach(function (p) { parallaxObserver.observe(p.el); });
    }

    function updateParallax() {
        if (!motionOK()) return;
        var vh = window.innerHeight;
        parallax.forEach(function (p) {
            if (!p.inView) return;
            var r = p.el.getBoundingClientRect();
            // 1 = just entering at the bottom, 0 = centred, -1 = leaving at the top
            var t = clamp((r.top + r.height / 2 - vh / 2) / (vh / 2 + r.height / 2), -1, 1);
            if (p.kind === "hero") {
                p.el.style.transform = "translate3d(0," + (Math.max(0, window.scrollY) * 0.12).toFixed(1) + "px,0) scale(1.06)";
            } else if (p.kind === "stamp") {
                p.el.style.transform = "rotate(" + (t * 14).toFixed(2) + "deg)";
            } else if (p.kind === "photo") {
                p.el.style.transform = "translate3d(0," + (t * -5).toFixed(2) + "%,0) scale(1.14)";
            }
        });
    }

    /* =====================================================================
       Carousels: native scroll-snap, with a counter, caption, progress line,
       arrow buttons and a slight parallax inside each photo
       ===================================================================== */

    function swapText(el, text) {
        if (el.textContent === text) return;
        el.textContent = text;
        if (!canAnimate) return;
        el.animate(motionOK()
            ? [{ opacity: 0, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }]
            : [{ opacity: 0 }, { opacity: 1 }],
        { duration: 220, easing: EASE_UI });
    }

    var carousels = $$("[data-carousel]").map(function (el) {
        var track = $("[data-track]", el);
        var slides = $$(".carousel__slide", track);
        var c = {
            root: el,
            track: track,
            slides: slides,
            imgs: slides.map(function (s) { return $("img", s); }),
            captions: slides.map(function (s) { return $(".carousel__open", s).getAttribute("data-caption"); }),
            current: $("[data-current]", el),
            caption: $(".carousel__caption", el),
            bar: $("[data-bar]", el),
            prev: $("[data-prev]", el),
            next: $("[data-next]", el),
            index: 0,
            target: null,
            idle: 0,
            ticking: false
        };
        $(".carousel__status", el).setAttribute("aria-live", "polite");

        c.prev.addEventListener("click", function () { step(c, -1); });
        c.next.addEventListener("click", function () { step(c, 1); });
        track.addEventListener("scroll", function () {
            clearTimeout(c.idle);
            c.idle = setTimeout(function () { c.target = null; }, 160);
            if (c.ticking) return;
            c.ticking = true;
            requestAnimationFrame(function () { c.ticking = false; updateCarousel(c); });
        }, { passive: true });
        return c;
    });

    function offsetOf(c, i) { return c.slides[i].offsetLeft - c.slides[0].offsetLeft; }
    function maxScroll(c) { return c.track.scrollWidth - c.track.clientWidth; }

    function indexFromScroll(c) {
        var x = c.track.scrollLeft;
        if (x >= maxScroll(c) - 4) return c.slides.length - 1;
        return clamp(Math.round(x / (offsetOf(c, 1) || 1)), 0, c.slides.length - 1);
    }

    function goTo(c, i, instant) {
        i = clamp(i, 0, c.slides.length - 1);
        c.target = instant ? null : i;
        c.track.scrollTo({ left: Math.min(offsetOf(c, i), maxScroll(c)), behavior: instant || !motionOK() ? "auto" : "smooth" });
    }

    function step(c, dir) {
        var from = c.target === null ? c.index : c.target;     // quick repeat clicks keep counting
        var to = from + dir;
        if (to < 0 || to > c.slides.length - 1) return;
        goTo(c, to);
    }

    function setDisabled(btn, off) {
        if (off) btn.setAttribute("aria-disabled", "true"); else btn.removeAttribute("aria-disabled");
    }

    function updateCarousel(c) {
        var x = c.track.scrollLeft;
        var max = maxScroll(c);
        var n = c.slides.length;
        var p = max > 0 ? clamp(x / max, 0, 1) : 1;
        c.bar.style.transform = "scaleX(" + (1 / n + (1 - 1 / n) * p).toFixed(4) + ")";
        setDisabled(c.prev, x <= 2);
        setDisabled(c.next, x >= max - 2);
        var i = indexFromScroll(c);
        if (i !== c.index) {
            c.index = i;
            swapText(c.current, String(i + 1));
            swapText(c.caption, c.captions[i]);
        }
        carouselParallax(c);
    }

    function carouselParallax(c) {
        if (!motionOK()) return;
        var stepWidth = offsetOf(c, 1) || 1;
        var x = c.track.scrollLeft;
        c.imgs.forEach(function (img, i) {
            var off = clamp((offsetOf(c, i) - x) / stepWidth, -1.2, 1.2);
            img.style.transform = "translate3d(" + (off * -4).toFixed(2) + "%,0,0) scale(1.1)";
        });
    }

    carousels.forEach(updateCarousel);

    /* =====================================================================
       Photo viewer
       ===================================================================== */

    var lb = $("#lightbox");
    var lbFigure = $(".lightbox__figure", lb);
    var lbStage = $(".lightbox__stage", lb);
    var lbScrim = $(".lightbox__scrim", lb);
    var lbImg = $(".lightbox__img", lb);
    var lbCaption = $("[data-lb-caption]", lb);
    var lbCount = $("[data-lb-count]", lb);
    var lbPrev = $("[data-lb-prev]", lb);
    var lbNext = $("[data-lb-next]", lb);

    var photos = $$("button[data-set]").map(function (btn) {
        var img = $("img", btn);
        var w = +img.getAttribute("width");
        var h = +img.getAttribute("height");
        return {
            btn: btn,
            thumb: img,
            set: btn.getAttribute("data-set"),
            src: btn.getAttribute("data-full"),
            alt: img.getAttribute("alt"),
            caption: btn.getAttribute("data-caption"),
            ratio: w && h ? w / h : 1.5
        };
    });
    var list = [];
    var index = 0;
    var sliding = false;
    var renderToken = 0;

    function preload(src) { var pre = new Image(); pre.src = src; }

    // Show the photo at once (the thumbnail is already loaded), then swap in the full size when it's ready
    function render() {
        var it = list[index];
        var token = ++renderToken;
        lbImg.style.setProperty("--ar", it.ratio);
        lbImg.alt = it.alt;
        lbCaption.textContent = it.caption;
        lbCount.textContent = list.length > 1 ? (index + 1) + " / " + list.length : "";
        var quick = it.thumb.complete && it.thumb.naturalWidth ? it.thumb.currentSrc : "";
        if (quick && quick.indexOf(it.src) === -1) {
            lbImg.src = quick;
            var full = new Image();
            full.onload = function () { if (token === renderToken) lbImg.src = it.src; };
            full.src = it.src;
        } else {
            lbImg.src = it.src;
        }
        if (list.length > 1) {
            preload(list[(index + 1) % list.length].src);
            preload(list[(index - 1 + list.length) % list.length].src);
        }
    }

    function resetStage() {
        lbStage.style.transition = "";
        lbStage.style.transform = "";
        lbStage.style.opacity = "";
        lbScrim.style.transition = "";
        lbScrim.style.opacity = "";
        if (canAnimate) {
            lbStage.getAnimations().forEach(function (a) { a.cancel(); });
            lbScrim.getAnimations().forEach(function (a) { a.cancel(); });
        }
        sliding = false;
    }

    function openLightbox(item, fromPointer) {
        list = photos.filter(function (it) { return it.set === item.set; });
        index = Math.max(0, list.indexOf(item));
        resetStage();
        lb.classList.remove("is-closing");
        // Opened by tap or click: the photo grows out of the one that was pressed
        var zoom = fromPointer && canAnimate && motionOK();
        lb.classList.toggle("is-zoom", zoom);
        render();
        var single = list.length < 2;
        lbPrev.hidden = single;
        lbNext.hidden = single;
        var from = item.btn.getBoundingClientRect();
        if (typeof lb.showModal === "function") lb.showModal(); else lb.setAttribute("open", "");
        document.body.classList.add("has-lightbox");
        if (!zoom) return;
        var to = lbImg.getBoundingClientRect();
        if (!to.width || !from.width) return;
        var dx = from.left + from.width / 2 - (to.left + to.width / 2);
        var dy = from.top + from.height / 2 - (to.top + to.height / 2);
        lbStage.animate([
            { transform: "translate(" + dx + "px," + dy + "px) scale(" + (from.width / to.width) + ")" },
            { transform: "none" }
        ], { duration: 460, easing: EASE_DRAWER });
    }

    function closeNow() {
        if (lb.open && typeof lb.close === "function") lb.close();
        else { lb.removeAttribute("open"); onClosed(); }
    }

    // Closing by pointer fades out (quicker than the open). Escape closes at once:
    // keyboard actions never wait on an animation.
    function closeLightbox() {
        if (!lb.open || lb.classList.contains("is-closing")) return;
        if (!canAnimate) { closeNow(); return; }
        lb.classList.remove("is-zoom");
        lb.classList.add("is-closing");
        var done = false;
        var finish = function () {
            if (done) return;
            done = true;
            closeNow();
        };
        lbFigure.addEventListener("animationend", finish, { once: true });
        setTimeout(finish, 260);
    }

    function onClosed() {
        lb.classList.remove("is-closing", "is-zoom");
        document.body.classList.remove("has-lightbox");
        resetStage();
        var it = list[index];
        if (!it) return;
        // Leave the carousel on the photo the guest was last looking at
        carousels.forEach(function (c) {
            if (c.root.contains(it.btn)) goTo(c, c.slides.indexOf(it.btn.closest(".carousel__slide")), true);
        });
        it.btn.focus({ preventScroll: true });
    }
    lb.addEventListener("close", onClosed);

    // Keyboard: instant
    function stepPhoto(d) { index = (index + d + list.length) % list.length; render(); }

    // Pointer and touch: the photo slides. fromX lets a swipe continue from the finger.
    function slide(dir, fromX) {
        if (list.length < 2 || sliding) return;
        if (!canAnimate || !motionOK()) { resetStage(); stepPhoto(dir); return; }
        sliding = true;
        lbStage.style.transition = "";
        var distance = Math.min(lbStage.offsetWidth * 0.35, 220);
        var out = lbStage.animate([
            { transform: "translateX(" + (fromX || 0) + "px)", opacity: lbStage.style.opacity || 1 },
            { transform: "translateX(" + (-dir * distance) + "px)", opacity: 0 }
        ], { duration: 170, easing: EASE_UI, fill: "forwards" });

        out.onfinish = function () {
            lbStage.style.transform = "";
            lbStage.style.opacity = "";
            stepPhoto(dir);
            var enter = function () {
                if (!sliding) return;
                out.cancel();
                lbStage.animate([
                    { transform: "translateX(" + (dir * 48) + "px)", opacity: 0 },
                    { transform: "none", opacity: 1 }
                ], { duration: 260, easing: EASE_UI });
                sliding = false;
            };
            // never slide in a photo that hasn't decoded yet
            var decoded = lbImg.decode ? lbImg.decode() : Promise.resolve();
            Promise.race([decoded, new Promise(function (r) { setTimeout(r, 400); })]).then(enter, enter);
        };
    }

    $("[data-lb-close]", lb).addEventListener("click", closeLightbox);
    lbPrev.addEventListener("click", function () { slide(-1); });
    lbNext.addEventListener("click", function () { slide(1); });

    var suppressClick = false;
    lb.addEventListener("click", function (e) {
        if (suppressClick) { suppressClick = false; return; }
        // the dark area around the photo closes the viewer
        if (e.target === lb || e.target === lbFigure || e.target === lbStage || e.target === lbScrim) closeLightbox();
    });
    lb.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" && list.length > 1) { e.preventDefault(); stepPhoto(1); }
        if (e.key === "ArrowLeft" && list.length > 1) { e.preventDefault(); stepPhoto(-1); }
    });

    /* Swipe: the photo follows the finger. Past 80 px, or a quick flick (> 0.11 px/ms),
       moves to the next photo. Swiping down closes. A second finger hands control
       back to the browser for pinch-zoom. */
    var drag = null;

    function endDrag(e) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        var d = drag;
        drag = null;
        if (!d.axis) return;
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 0);

        var elapsed = Math.max(1, performance.now() - d.t);
        var dist = d.axis === "x" ? d.dx : d.dy;
        var velocity = Math.abs(dist) / elapsed;
        var cancelled = e && e.type === "pointercancel";

        if (!cancelled && d.axis === "x" && list.length > 1 && (Math.abs(d.dx) > 80 || velocity > 0.11)) {
            slide(d.dx < 0 ? 1 : -1, d.dx);
            return;
        }
        if (!cancelled && d.axis === "y" && d.dy > 0 && (d.dy > 120 || velocity > 0.11)) {
            closeFromDrag(d.dy);
            return;
        }
        // not far or fast enough: settle back
        lbStage.style.transition = "transform 260ms " + EASE_UI + ", opacity 260ms " + EASE_UI;
        lbScrim.style.transition = "opacity 260ms " + EASE_UI;
        lbStage.style.transform = "";
        lbStage.style.opacity = "";
        lbScrim.style.opacity = "";
    }

    function closeFromDrag(dy) {
        if (!canAnimate) { closeNow(); return; }
        var h = window.innerHeight;
        lbScrim.animate([{ opacity: lbScrim.style.opacity || 1 }, { opacity: 0 }], { duration: 200, easing: EASE_UI, fill: "forwards" });
        lbStage.animate([
            { transform: "translateY(" + dy + "px)", opacity: lbStage.style.opacity || 1 },
            { transform: "translateY(" + (dy + h * 0.25) + "px)", opacity: 0 }
        ], { duration: 200, easing: EASE_UI, fill: "forwards" }).onfinish = closeNow;
    }

    lbFigure.addEventListener("pointerdown", function (e) {
        if (e.pointerType === "mouse") return;          // mouse users have buttons and arrow keys
        if (drag) { endDrag({ pointerId: drag.id, type: "pointercancel" }); return; }
        if (sliding) return;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), axis: null, dx: 0, dy: 0 };
    });

    lbFigure.addEventListener("pointermove", function (e) {
        if (!drag || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x;
        var dy = e.clientY - drag.y;
        if (!drag.axis) {
            if (Math.hypot(dx, dy) < 8) return;
            drag.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
            drag.t = performance.now();
            try { lbFigure.setPointerCapture(e.pointerId); } catch (err) { /* already released */ }
            if (canAnimate) lbStage.getAnimations().forEach(function (a) { a.cancel(); });
            lbStage.style.transition = "none";
            lbScrim.style.transition = "none";
        }
        drag.dx = dx;
        drag.dy = dy;

        if (drag.axis === "x") {
            // a single photo has nowhere to go: resist instead of hitting a wall
            var x = list.length > 1 ? dx : dx * 0.25;
            lbStage.style.transform = "translateX(" + x + "px)";
        } else {
            // down follows the finger, up is damped
            var y = dy > 0 ? dy : -Math.sqrt(-dy) * 3;
            var pull = Math.min(1, Math.max(0, dy) / 400);
            lbStage.style.transform = "translateY(" + y + "px)";
            lbStage.style.opacity = String(1 - pull * 0.3);
            lbScrim.style.opacity = String(1 - pull * 0.6);
        }
    });

    lbFigure.addEventListener("pointerup", endDrag);
    lbFigure.addEventListener("pointercancel", endDrag);

    photos.forEach(function (it) {
        it.btn.addEventListener("click", function (e) { openLightbox(it, e.detail > 0); });
    });

    /* =====================================================================
       Reservation request form
       ===================================================================== */

    var form = $("#booking-form");
    var apartment = $("#apartment");
    var guests = $("#guests");
    var checkin = $("#checkin");
    var checkout = $("#checkout");
    var nightsEl = $("[data-nights]", form);
    var statusEl = $(".form-status", form);
    var MAX_GUESTS = { suite: 8, studio: 3 };

    function iso(d) { return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
    function addDays(isoDate, n) { var d = new Date(isoDate + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); }
    function nightsBetween(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 86400000); }

    var today = iso(new Date());
    checkin.min = today;
    checkout.min = addDays(today, 1);

    function updateNights() {
        var n = checkin.value && checkout.value ? nightsBetween(checkin.value, checkout.value) : 0;
        var one = n % 10 === 1 && n % 100 !== 11 && (LANG === "mk" || n === 1);
        nightsEl.textContent = n > 0 ? n + " " + (one ? T.night : T.nights) : "";
    }

    checkin.addEventListener("change", function () {
        if (!checkin.value) return;
        checkout.min = addDays(checkin.value, 1);
        if (!checkout.value || checkout.value <= checkin.value) checkout.value = addDays(checkin.value, 1);
        clearError(checkout);
        updateNights();
    });
    checkout.addEventListener("change", updateNights);

    apartment.addEventListener("change", function () {
        var max = MAX_GUESTS[apartment.value] || 8;
        guests.max = max;
        if (+guests.value > max) guests.value = max;
        clearError(apartment);
        clearError(guests);
    });

    // "Request this apartment" picks the apartment in the form
    $$("[data-apartment]").forEach(function (a) {
        a.addEventListener("click", function () {
            apartment.value = a.getAttribute("data-apartment");
            apartment.dispatchEvent(new Event("change"));
            // wait for the smooth scroll to land before moving focus
            setTimeout(function () { $("#name").focus({ preventScroll: true }); }, motionOK() ? 700 : 0);
        });
    });

    function messageFor(field) {
        var v = field.validity;
        if (v.valueMissing) return T.required[field.name] || T.requiredOther;
        if (v.typeMismatch && field.type === "email") return T.emailFormat;
        if (v.rangeOverflow && field.name === "guests") return T.guestsMax(field.max);
        if (v.rangeUnderflow && field.name === "guests") return T.guestsMin;
        if (v.badInput && field.name === "guests") return T.required.guests;
        if (v.rangeUnderflow && field.type === "date") return field.name === "checkout" ? T.checkoutAfter : T.fromToday;
        return field.validationMessage;
    }

    function showError(field, msg) {
        clearError(field);
        var id = field.id + "-error";
        var p = document.createElement("p");
        p.className = "field-error";
        p.id = id;
        p.textContent = msg;
        field.parentNode.appendChild(p);
        field.setAttribute("aria-invalid", "true");
        field.setAttribute("aria-describedby", id);
        if (canAnimate && motionOK()) {
            p.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: EASE_UI });
        }
    }

    function clearError(field) {
        var old = document.getElementById(field.id + "-error");
        if (old) old.remove();
        field.removeAttribute("aria-invalid");
        field.removeAttribute("aria-describedby");
    }

    $$("input, select, textarea", form).forEach(function (f) {
        f.addEventListener("input", function () { if (f.getAttribute("aria-invalid")) clearError(f); });
        f.addEventListener("blur", function () { if (f.value && !f.checkValidity()) showError(f, messageFor(f)); });
    });

    var submitBtn = $("button[type=submit]", form);
    var submitLabel = $(".btn__label", submitBtn);

    // Label swap with a short blur, so the two words read as one change
    function setLabel(text, loading) {
        submitBtn.classList.add("is-swapping");
        setTimeout(function () {
            submitLabel.textContent = text;
            submitBtn.classList.toggle("is-loading", loading);
            submitBtn.classList.remove("is-swapping");
        }, motionOK() ? 100 : 0);
    }

    form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (submitBtn.disabled) return;

        var fields = $$("input:not([type=hidden]):not([name=_gotcha]), select, textarea", form);
        var firstBad = null;
        fields.forEach(function (f) {
            if (!f.checkValidity()) { showError(f, messageFor(f)); firstBad = firstBad || f; }
            else clearError(f);
        });
        if (firstBad) { firstBad.focus(); return; }

        submitBtn.disabled = true;
        submitBtn.setAttribute("aria-busy", "true");
        setLabel(T.sending, true);
        statusEl.className = "form-status";
        statusEl.textContent = "";

        var email = $("#email").value;
        fetch(form.action, {
            method: "POST",
            body: new FormData(form),
            headers: { Accept: "application/json" }
        }).then(function (res) {
            if (!res.ok) throw new Error("Request failed");
            form.innerHTML =
                '<div class="form-done" tabindex="-1">' +
                '<h3><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16"/><path d="M11 18.5l5 5 9-10"/></svg></h3>' +
                "<p></p>" +
                "</div>";
            $(".form-done h3", form).appendChild(document.createTextNode(T.doneTitle));
            var doneText = $(".form-done p", form);
            doneText.appendChild(document.createTextNode(T.doneBefore));
            doneText.appendChild(document.createElement("strong"));
            doneText.appendChild(document.createTextNode(T.doneAfter));
            $(".form-done strong", form).textContent = email;
            $(".form-done", form).focus({ preventScroll: true });
        }).catch(function () {
            submitBtn.disabled = false;
            submitBtn.removeAttribute("aria-busy");
            setLabel(T.send, false);
            statusEl.className = "form-status is-error";
            statusEl.textContent = T.failed;
        });
    });

    /* =====================================================================
       Booking bar (phones): only after the hero buttons have scrolled away,
       and out of the way while the form is on screen or the menu is open
       ===================================================================== */

    var heroPassed = false;
    var reserveVisible = false;

    function updateBar() {
        if (bar) bar.classList.toggle("is-hidden", !heroPassed || reserveVisible || menuIsOpen());
    }

    if (bar && hasIO) {
        new IntersectionObserver(function (entries) {
            var e = entries[entries.length - 1];
            heroPassed = !e.isIntersecting && e.boundingClientRect.bottom < window.innerHeight / 2;
            updateBar();
        }, { rootMargin: "-" + header.offsetHeight + "px 0px 0px 0px" }).observe($("[data-hero-actions]"));
        new IntersectionObserver(function (entries) {
            reserveVisible = entries[entries.length - 1].isIntersecting;
            updateBar();
        }, { threshold: 0.05 }).observe($("#reserve"));
    } else if (bar) {
        bar.classList.remove("is-hidden");
    }

    /* =====================================================================
       Scroll loop, resizing, and changes to the motion preference
       ===================================================================== */

    var ticking = false;
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(function () {
            ticking = false;
            var y = window.scrollY;
            updateHeader(y);
            updateParallax();
            flushAtBottom(y);
        });
    }
    window.addEventListener("scroll", onScroll, { passive: true });

    var resizeTimer = 0;
    window.addEventListener("resize", function () {
        onScroll();
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
            placePill(true);
            carousels.forEach(updateCarousel);
        }, 120);
    });

    onMediaChange(reduceQuery, function () {
        if (motionOK()) {
            carousels.forEach(carouselParallax);
            updateParallax();
            return;
        }
        parallax.forEach(function (p) { p.el.style.transform = ""; });
        carousels.forEach(function (c) { c.imgs.forEach(function (img) { img.style.transform = ""; }); });
    });

    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placePill(true); });
    onScroll();
})();
