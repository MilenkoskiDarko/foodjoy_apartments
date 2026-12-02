/* Foodjoy Apartments: small vanilla script, no dependencies. */
(function () {
    "use strict";

    var $ = function (sel, root) { return (root || document).querySelector(sel); };
    var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

    /* ---------- Header: border on scroll ---------- */
    var header = $(".site-header");
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    /* ---------- Mobile menu ---------- */
    var toggle = $(".menu-toggle");
    var nav = $("#site-nav");
    var closeMenu = function () {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.textContent = "Menu";
    };
    toggle.addEventListener("click", function () {
        var open = nav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(open));
        toggle.textContent = open ? "Close" : "Menu";
    });
    $$("a", nav).forEach(function (a) { a.addEventListener("click", closeMenu); });
    document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && nav.classList.contains("is-open")) { closeMenu(); toggle.focus(); }
    });

    /* ---------- Gallery data (read from the markup) ---------- */
    var items = $$(".gallery__item").map(function (li) {
        var img = $("img", li);
        return {
            li: li,
            set: li.getAttribute("data-set"),
            src: img.getAttribute("src"),
            alt: img.getAttribute("alt"),
            caption: $("figcaption", li).textContent
        };
    });

    /* ---------- Gallery filters ---------- */
    var filterButtons = $$(".filters button");
    var currentFilter = "all";
    filterButtons.forEach(function (btn) {
        btn.addEventListener("click", function () {
            currentFilter = btn.getAttribute("data-filter");
            filterButtons.forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
            items.forEach(function (it) { it.li.hidden = currentFilter !== "all" && it.set !== currentFilter; });
        });
    });

    /* ---------- Lightbox ---------- */
    var lb = $("#lightbox");
    var lbImg = $(".lightbox__img", lb);
    var lbCaption = $("[data-lb-caption]", lb);
    var lbCount = $("[data-lb-count]", lb);
    var list = [];
    var index = 0;
    var opener = null;

    function render() {
        var it = list[index];
        lbImg.src = it.src;
        lbImg.alt = it.alt;
        lbCaption.textContent = it.caption;
        lbCount.textContent = (index + 1) + " / " + list.length;
        // warm the cache for the next photo
        var next = list[(index + 1) % list.length];
        if (next) { var pre = new Image(); pre.src = next.src; }
    }

    function openLightbox(set, startSrc, trigger) {
        list = items.filter(function (it) { return set === "all" || it.set === set; });
        if (!list.length) return;
        index = Math.max(0, list.findIndex(function (it) { return it.src === startSrc; }));
        opener = trigger || null;
        render();
        var single = list.length < 2;
        $("[data-lb-prev]", lb).hidden = single;
        $("[data-lb-next]", lb).hidden = single;
        if (typeof lb.showModal === "function") { lb.showModal(); } else { lb.setAttribute("open", ""); }
        document.body.classList.add("has-lightbox");
    }

    function closeLightbox() {
        if (lb.open && typeof lb.close === "function") { lb.close(); } else { lb.removeAttribute("open"); }
    }

    function step(d) { index = (index + d + list.length) % list.length; render(); }

    lb.addEventListener("close", function () {
        document.body.classList.remove("has-lightbox");
        if (opener) opener.focus();
    });
    $("[data-lb-close]", lb).addEventListener("click", closeLightbox);
    $("[data-lb-prev]", lb).addEventListener("click", function () { step(-1); });
    $("[data-lb-next]", lb).addEventListener("click", function () { step(1); });
    lb.addEventListener("click", function (e) {
        // click on the dark area (not the photo or a button) closes
        if (e.target === lb || e.target.classList.contains("lightbox__figure")) closeLightbox();
    });
    lb.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    });

    var touchX = null;
    lb.addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) {
        if (touchX === null) return;
        var dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
        touchX = null;
    });

    items.forEach(function (it) {
        $(".gallery__open", it.li).addEventListener("click", function (e) {
            openLightbox(currentFilter, it.src, e.currentTarget);
        });
    });

    $$("[data-open-set]").forEach(function (btn) {
        btn.addEventListener("click", function () {
            var img = $("img", btn);
            openLightbox(btn.getAttribute("data-open-set"), img ? img.getAttribute("src") : null, btn);
        });
    });

    /* ---------- Booking form ---------- */
    var form = $("#booking-form");
    var apartment = $("#apartment");
    var guests = $("#guests");
    var checkin = $("#checkin");
    var checkout = $("#checkout");
    var statusEl = $(".form-status", form);
    var MAX_GUESTS = { suite: 8, studio: 3 };

    function iso(d) {
        var tz = d.getTimezoneOffset() * 60000;
        return new Date(d - tz).toISOString().slice(0, 10);
    }
    function addDays(isoDate, n) {
        var d = new Date(isoDate + "T12:00:00");
        d.setDate(d.getDate() + n);
        return iso(d);
    }

    var today = iso(new Date());
    checkin.min = today;
    checkout.min = addDays(today, 1);

    checkin.addEventListener("change", function () {
        if (!checkin.value) return;
        checkout.min = addDays(checkin.value, 1);
        if (!checkout.value || checkout.value <= checkin.value) checkout.value = addDays(checkin.value, 1);
        clearError(checkout);
    });

    apartment.addEventListener("change", function () {
        var max = MAX_GUESTS[apartment.value] || 8;
        guests.max = max;
        if (+guests.value > max) guests.value = max;
        clearError(apartment);
    });

    // "Request this apartment" buttons pre-select the apartment
    $$("[data-apartment]").forEach(function (a) {
        a.addEventListener("click", function () {
            apartment.value = a.getAttribute("data-apartment");
            apartment.dispatchEvent(new Event("change"));
            setTimeout(function () { $("#name").focus({ preventScroll: true }); }, 450);
        });
    });

    /* Inline validation messages */
    function messageFor(field) {
        var v = field.validity;
        if (v.valueMissing) {
            return {
                name: "Enter your name.",
                email: "Enter your email so we can reply.",
                apartment: "Choose an apartment.",
                guests: "Enter the number of guests.",
                checkin: "Choose a check-in date.",
                checkout: "Choose a check-out date."
            }[field.name] || "This field is required.";
        }
        if (v.typeMismatch && field.type === "email") return "Enter an email address like name@example.com.";
        if (v.rangeOverflow && field.name === "guests") return "This apartment sleeps up to " + field.max + " guests.";
        if (v.rangeUnderflow && field.name === "guests") return "Enter at least 1 guest.";
        if (v.rangeUnderflow && field.type === "date") {
            return field.name === "checkout" ? "Check-out must be after check-in." : "Choose a date from today onwards.";
        }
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

    form.addEventListener("submit", function (e) {
        e.preventDefault();

        var fields = $$("input:not([type=hidden]):not([name=_gotcha]), select, textarea", form);
        var firstBad = null;
        fields.forEach(function (f) {
            if (!f.checkValidity()) { showError(f, messageFor(f)); firstBad = firstBad || f; }
            else { clearError(f); }
        });
        if (firstBad) { firstBad.focus(); return; }

        var btn = $("button[type=submit]", form);
        btn.disabled = true;
        btn.textContent = "Sending…";
        statusEl.className = "form-status";
        statusEl.textContent = "";

        fetch(form.action, {
            method: "POST",
            body: new FormData(form),
            headers: { Accept: "application/json" }
        }).then(function (res) {
            if (!res.ok) throw new Error("Request failed");
            var email = $("#email").value;
            form.innerHTML =
                '<div class="form-done" tabindex="-1">' +
                "<h3>Request sent</h3>" +
                "<p>Thank you. We’ll reply to <strong></strong> to confirm availability for your dates.</p>" +
                "</div>";
            $(".form-done strong", form).textContent = email;
            $(".form-done", form).focus();
        }).catch(function () {
            btn.disabled = false;
            btn.textContent = "Send request";
            statusEl.className = "form-status is-error";
            statusEl.textContent = "Your request didn’t go through. Check your connection and try again, or email us directly.";
        });
    });

    /* ---------- Mobile booking bar ----------
       Shown only once the hero buttons have scrolled away,
       and hidden again while the form is on screen. */
    var bar = $("[data-mobile-cta]");
    var heroActions = $("[data-hero-actions]");
    var reserve = $("#reserve");
    if (bar && heroActions && reserve && "IntersectionObserver" in window) {
        var heroVisible = true, formVisible = false;
        var update = function () { bar.classList.toggle("is-hidden", heroVisible || formVisible); };
        bar.classList.add("is-hidden");
        new IntersectionObserver(function (entries) {
            heroVisible = entries[0].isIntersecting; update();
        }).observe(heroActions);
        new IntersectionObserver(function (entries) {
            formVisible = entries[0].isIntersecting; update();
        }, { threshold: 0.05 }).observe(reserve);
    }
})();
