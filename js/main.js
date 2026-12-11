(function () {
  "use strict";

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  var header = document.querySelector(".site-header");

  function setOpen(open, returnFocus) {
    if (!toggle || !nav) return;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    nav.classList.toggle("is-open", open);
    if (returnFocus) toggle.focus();
  }

  function isOpen() {
    return toggle && toggle.getAttribute("aria-expanded") === "true";
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = !isOpen();
      setOpen(open);
      if (open) {
        var firstLink = nav.querySelector("a[href]");
        if (firstLink) firstLink.focus();
      }
    });

    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });

    nav.addEventListener("keydown", function (e) {
      if (!isOpen() || e.key !== "Tab") return;
      var links = nav.querySelectorAll("a[href]");
      if (e.shiftKey && e.target === links[0]) {
        e.preventDefault();
        setOpen(false, true);
      } else if (!e.shiftKey && e.target === links[links.length - 1]) {
        // The menu sits before its toggle in the desktop markup. Continue
        // beyond the header when tabbing out of its last mobile link.
        var next = Array.prototype.find.call(
          document.querySelectorAll("a[href], button, input, select, textarea, [tabindex]"),
          function (element) {
            return !header.contains(element) &&
              (toggle.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) &&
              !element.disabled && element.tabIndex >= 0 && element.getClientRects().length;
          }
        );
        if (next) {
          e.preventDefault();
          setOpen(false);
          next.focus();
        }
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) {
        e.preventDefault();
        setOpen(false, true);
      }
    });

    document.addEventListener("focusin", function (e) {
      if (isOpen() && e.target !== toggle && !nav.contains(e.target)) setOpen(false);
    });

    document.addEventListener("click", function (e) {
      if (header && !header.contains(e.target)) setOpen(false);
    });

    if (typeof window.matchMedia === "function") {
      var mq = window.matchMedia("(min-width: 1000px)");
      var onChange = function () {
        setOpen(false, !mq.matches && nav.contains(document.activeElement));
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  var form = document.getElementById("consult-form");
  var topic = document.getElementById("inquiry-topic");
  if (form && topic) {
    var toolNames = {
      mic: "MIC Risk Evaluator",
      hic: "HIC FFS Tool",
      haz: "Steel Chemistry / HAZ Toughness Predictor",
      eca: "ECA / FAD Tool",
      co2: "Dense-Phase CO2 Pipeline Tool"
    };
    // Allowlisted prefill only: ?tool= takes precedence over ?service=.
    var serviceNames = {
      integrity: "Pipeline integrity and corrosion",
      ffs: "Fracture mechanics and fitness-for-service",
      materials: "Materials selection and mill qualification",
      welding: "Welding technology and HAZ",
      inspection: "Specialized inspection of critical components",
      co2: "Dense-phase CO2 pipeline engineering"
    };
    var params = new URLSearchParams(window.location.search);
    var selectedTool = params.get("tool");
    var selectedService = params.get("service");
    if (Object.prototype.hasOwnProperty.call(toolNames, selectedTool)) {
      topic.value = toolNames[selectedTool];
    } else if (Object.prototype.hasOwnProperty.call(serviceNames, selectedService)) {
      topic.value = serviceNames[selectedService];
    }

    var subject = form.querySelector('input[name="_subject"]');
    function updateSubject() {
      if (!subject) return;
      var detail = topic.value.replace(/[\r\n]+/g, " ").trim().slice(0, 120);
      subject.value = "Consult request — EC&A website" + (detail ? " — " + detail : "");
    }
    updateSubject();
    topic.addEventListener("input", updateSubject);
    form.addEventListener("submit", updateSubject);
  }

  // GA4 events. Only link type, page path, and allowlisted ids are sent;
  // form contents are never sent to analytics.
  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params);
  }
  document.addEventListener("click", function (e) {
    var link = e.target.closest && e.target.closest("a[href]");
    if (!link) return;
    var href = link.getAttribute("href") || "";
    var page = window.location.pathname;
    if (/^mailto:help@ecasolutionseng\.com/i.test(href)) {
      track("email_click", { page_path: page });
      return;
    }
    if (!/contact\.html/.test(href)) return;
    var tool = (href.match(/[?&]tool=([a-z0-9]+)/) || [])[1];
    if (tool) {
      track("tool_access_click", { tool_id: tool, page_path: page });
      return;
    }
    track("cta_click", {
      page_path: page,
      service_id: (href.match(/[?&]service=([a-z0-9]+)/) || [])[1] || "",
      link_text: (link.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60)
    });
  });
  // A thank-you view means a submission attempt, not confirmed delivery.
  if (/\/thank-you(\.html)?$/.test(window.location.pathname)) {
    track("contact_thank_you_view", { page_path: window.location.pathname });
  }

  // Click-to-load video: the YouTube player loads only after the visitor asks for it.
  Array.prototype.forEach.call(document.querySelectorAll(".video-facade"), function (button) {
    button.addEventListener("click", function () {
      var id = button.getAttribute("data-video-id");
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id || "")) return;
      var frame = document.createElement("iframe");
      frame.src = "https://www.youtube.com/embed/" + id + "?autoplay=1";
      frame.title = button.getAttribute("data-video-title") || "Video";
      frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      frame.setAttribute("allowfullscreen", "");
      button.parentNode.replaceChild(frame, button);
      frame.focus();
    });
  });

  // Fade hero copy and section blocks once as they enter. No stagger.
  // translate is separate from the transform used by card hover.
  function initReveal() {
    if (!("IntersectionObserver" in window)) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var itemSelector = ".card, .case-card, .note-card, .tool-panel, .tool-card, .cred, .background-block";
    var targets = [];

    function push(el) {
      if (el && targets.indexOf(el) === -1) targets.push(el);
    }

    Array.prototype.forEach.call(
      document.querySelectorAll(".hero-content, .page-hero .wrap, .sector-strip"),
      push
    );

    Array.prototype.forEach.call(
      document.querySelectorAll("main .section, main .cta-band, main .client-strip"),
      function (block) {
        var items = block.querySelectorAll(itemSelector);
        var wrap = block.querySelector(":scope > .wrap");
        if (!items.length) {
          push(wrap || block);
          return;
        }
        Array.prototype.forEach.call((wrap || block).children, function (child) {
          if (child.matches(itemSelector) || child.querySelector(itemSelector)) return;
          push(child);
        });
        Array.prototype.forEach.call(items, push);
      }
    );

    Array.prototype.forEach.call(document.querySelectorAll("main .offer"), push);
    if (!targets.length) return;

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      });
    }, { root: null, rootMargin: "0px 0px 12% 0px", threshold: 0 });

    targets.forEach(function (el) { el.classList.add("reveal"); });

    document.addEventListener("focusin", function (e) {
      var block = e.target.closest && e.target.closest(".reveal");
      if (!block || block.classList.contains("is-in")) return;
      block.classList.add("is-in");
      observer.unobserve(block);
    });

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        targets.forEach(function (el) {
          if (!el.classList.contains("is-in")) observer.observe(el);
        });
      });
    });
  }

  initReveal();

})();
