/* ==========================================================================
   Kelto — interactions: nav, reveal, calculators, scenario tabs, FAQ, forms
   ========================================================================== */
(() => {
  "use strict";

  /* ---------- Helpers ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const fmtMoney = (n) => Math.round(n).toLocaleString("fr-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 });

  /* ---------- Sticky header shadow ---------- */
  const header = $("#siteHeader");
  const scrollProgress = $("#scrollProgress");
  const onScroll = () => {
    header.classList.toggle("scrolled", window.scrollY > 8);
    $("#backToTop").classList.toggle("visible", window.scrollY > 600);
    if (scrollProgress) {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min((window.scrollY / docHeight) * 100, 100) : 0;
      scrollProgress.style.width = pct + "%";
    }
  };
  document.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Logo marquee: duplicate track content for a seamless loop ---------- */
  const logoTrack = $(".logo-track");
  if (logoTrack) {
    logoTrack.setAttribute("aria-hidden", "true");
    logoTrack.innerHTML += logoTrack.innerHTML;
  }

  /* ---------- Testimonials marquee: duplicate track content for a seamless loop ---------- */
  const testimonialsTrack = $("#testimonialsTrack");
  if (testimonialsTrack) {
    testimonialsTrack.innerHTML += testimonialsTrack.innerHTML;
  }

  /* ---------- Load image assets stored as small base64 text files ----------
     Images are kept as separate small text files under assets/img/ (instead
     of being embedded inline) so they stay reliable to store/update. This
     fetches each one and injects it as a data: URI once loaded. Retries with
     an increasing delay on failure before finally giving up silently.

     Larger images (photos) are split across several small chunk files named
     "<base>-00.txt", "<base>-01.txt", etc. — set data-img-chunks="N" on the
     element (N = number of chunk files) and data-img-src to the shared name
     prefix (without the "-NN.txt" suffix) to use this mode. ---------- */
  const ASSETS_BASE = "https://kelto-assets.vercel.app/";
  const ASSET_MAX_ATTEMPTS = 3;
  function loadAsset(img, path, attempt = 0, base = ASSETS_BASE, mime = "image/png") {
    fetch(base + path)
      .then((r) => {
        if (!r.ok) throw new Error("Asset fetch failed: " + r.status);
        return r.text();
      })
      .then((text) => {
        img.src = "data:" + mime + ";base64," + text.replace(/\s+/g, "");
      })
      .catch(() => {
        if (attempt + 1 < ASSET_MAX_ATTEMPTS) {
          setTimeout(() => loadAsset(img, path, attempt + 1, base, mime), 600 * (attempt + 1));
        }
      });
  }
  function loadChunkedAsset(img, basePath, chunkCount, attempt = 0, base = ASSETS_BASE, mime = "image/jpeg") {
    const indices = Array.from({ length: chunkCount }, (_, i) => String(i).padStart(2, "0"));
    Promise.all(
      indices.map((n) =>
        fetch(base + basePath + "-" + n + ".txt").then((r) => {
          if (!r.ok) throw new Error("Chunk fetch failed: " + r.status);
          return r.text();
        })
      )
    )
      .then((parts) => {
        img.src = "data:" + mime + ";base64," + parts.join("").replace(/\s+/g, "");
      })
      .catch(() => {
        if (attempt + 1 < ASSET_MAX_ATTEMPTS) {
          setTimeout(() => loadChunkedAsset(img, basePath, chunkCount, attempt + 1, base, mime), 600 * (attempt + 1));
        }
      });
  }
  $$("[data-img-src]").forEach((img) => {
    const base = img.getAttribute("data-img-base") || ASSETS_BASE;
    const mime = img.getAttribute("data-img-mime") || "image/png";
    const chunks = parseInt(img.getAttribute("data-img-chunks") || "0", 10);
    if (chunks > 0) {
      loadChunkedAsset(img, img.getAttribute("data-img-src"), chunks, 0, base, mime);
    } else {
      loadAsset(img, img.getAttribute("data-img-src"), 0, base, mime);
    }
  });

  /* ---------- Mobile nav ---------- */
  const navToggle = $("#navToggle");
  const mainNav = $("#mainNav");
  navToggle.addEventListener("click", () => {
    const open = mainNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
  });
  $$(".main-nav a").forEach((a) => a.addEventListener("click", () => {
    mainNav.classList.remove("open");
    navToggle.setAttribute("aria-expanded", "false");
  }));

  /* ---------- Back to top ---------- */
  $("#backToTop").addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

  /* ---------- Scroll reveal ---------- */
  const revealItems = $$(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.15 });
    revealItems.forEach((el) => io.observe(el));
  } else {
    revealItems.forEach((el) => el.classList.add("in-view"));
  }

  /* ---------- Subtle scroll parallax on background photos ---------- */
  const parallaxEls = $$("[data-parallax]");
  if (parallaxEls.length && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    let parallaxTicking = false;
    const updateParallax = () => {
      const vh = window.innerHeight;
      parallaxEls.forEach((el) => {
        const parent = el.parentElement;
        if (!parent) return;
        const rect = parent.getBoundingClientRect();
        const progressRaw = (rect.top + rect.height / 2 - vh / 2) / vh;
        const progress = Math.max(-1, Math.min(1, progressRaw));
        el.style.transform = `translateY(${(progress * 18).toFixed(1)}px) scale(1.1)`;
      });
      parallaxTicking = false;
    };
    const onParallaxScroll = () => {
      if (!parallaxTicking) {
        parallaxTicking = true;
        requestAnimationFrame(updateParallax);
      }
    };
    window.addEventListener("scroll", onParallaxScroll, { passive: true });
    window.addEventListener("resize", onParallaxScroll);
    updateParallax();
  }

  /* ---------- Progressive scroll blur on background visuals ----------
     Elements marked data-blur-scroll (hero background + constellation
     canvas, plus the section background photos) drift softly out of
     focus the moment the page scrolls, using the same viewport-center
     distance metric as the parallax effect above. Respects
     prefers-reduced-motion by simply not running. ---------- */
  const blurEls = $$("[data-blur-scroll]");
  if (blurEls.length && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    let blurTicking = false;
    const updateBlur = () => {
      const vh = window.innerHeight;
      blurEls.forEach((el) => {
        const target = el.parentElement || el;
        const rect = target.getBoundingClientRect();
        const progressRaw = (rect.top + rect.height / 2 - vh / 2) / vh;
        const progress = Math.min(1, Math.abs(progressRaw) * 1.4);
        const maxBlur = parseFloat(el.getAttribute("data-blur-max")) || 6;
        el.style.filter = `blur(${(progress * maxBlur).toFixed(2)}px)`;
      });
      blurTicking = false;
    };
    const onBlurScroll = () => {
      if (!blurTicking) {
        blurTicking = true;
        requestAnimationFrame(updateBlur);
      }
    };
    window.addEventListener("scroll", onBlurScroll, { passive: true });
    window.addEventListener("resize", onBlurScroll);
    updateBlur();
  }

  /* ---------- Scroll-spy active nav link ---------- */
  const navLinks = $$(".main-nav a[href^='#']");
  const spySections = navLinks
    .map((a) => document.getElementById(a.getAttribute("href").slice(1)))
    .filter(Boolean);
  if ("IntersectionObserver" in window && spySections.length) {
    const ioSpy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const link = navLinks.find((a) => a.getAttribute("href") === "#" + entry.target.id);
        if (!link) return;
        if (entry.isIntersecting) {
          navLinks.forEach((a) => a.classList.remove("active"));
          link.classList.add("active");
        }
      });
    }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
    spySections.forEach((sec) => ioSpy.observe(sec));
  }

  /* ---------- Animated counters ---------- */
  const counters = $$(".stat-number");
  const animateCounter = (el) => {
    const target = parseInt(el.dataset.count, 10);
    const duration = 2200;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased).toLocaleString("fr-CA");
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ("IntersectionObserver" in window && counters.length) {
    const ioCounters = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          ioCounters.unobserve(entry.target);
        }
      });
    }, { threshold: 0.4 });
    counters.forEach((el) => ioCounters.observe(el));
  }

  /* ---------- Calculator tabs ---------- */
  const calcTabs = $$(".calc-tab");
  const calcPanels = $$(".calc-panel");
  calcTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      calcTabs.forEach((t) => { t.classList.remove("active"); t.setAttribute("aria-selected", "false"); });
      calcPanels.forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
      $(`#calc-${tab.dataset.calc}`).classList.add("active");
    });
  });

  /* ---------- Mortgage math ----------
     Canadian mortgages: nominal rate compounded semi-annually by law,
     converted to an effective rate per payment period.
  */
  function paymentAmount(principal, annualRatePct, amortYears, paymentsPerYear) {
    if (principal <= 0 || amortYears <= 0) return 0;
    const nominal = annualRatePct / 100;
    const semiAnnualRate = nominal / 2;
    // effective rate per payment period, derived from semi-annual compounding
    const ratePerPeriod = Math.pow(1 + semiAnnualRate, 2 / paymentsPerYear) - 1;
    const totalPayments = amortYears * paymentsPerYear;
    if (ratePerPeriod === 0) return principal / totalPayments;
    const factor = Math.pow(1 + ratePerPeriod, totalPayments);
    return principal * (ratePerPeriod * factor) / (factor - 1);
  }

  function maxPrincipalFromPayment(payment, annualRatePct, amortYears, paymentsPerYear) {
    const nominal = annualRatePct / 100;
    const semiAnnualRate = nominal / 2;
    const ratePerPeriod = Math.pow(1 + semiAnnualRate, 2 / paymentsPerYear) - 1;
    const totalPayments = amortYears * paymentsPerYear;
    if (ratePerPeriod === 0) return payment * totalPayments;
    const factor = Math.pow(1 + ratePerPeriod, totalPayments);
    return payment * (factor - 1) / (ratePerPeriod * factor);
  }

  /* ---------- Calc 1: Paiement hypothécaire ---------- */
  const pMontant = $("#pMontant"), pTaux = $("#pTaux"), pAmort = $("#pAmort"), pAmortVal = $("#pAmortVal"), pFreq = $("#pFreq");
  const pPaiement = $("#pPaiement"), pCapital = $("#pCapital"), pInterets = $("#pInterets"), pTotal = $("#pTotal"), pDonut = $("#pDonut");

  function updatePaymentCalc() {
    const principal = parseFloat(pMontant.value) || 0;
    const rate = parseFloat(pTaux.value) || 0;
    const years = parseInt(pAmort.value, 10);
    const freq = parseInt(pFreq.value, 10);
    pAmortVal.textContent = `${years} ans`;

    const payment = paymentAmount(principal, rate, years, freq);
    const totalPaid = payment * years * freq;
    const totalInterest = Math.max(totalPaid - principal, 0);

    pPaiement.textContent = fmtMoney(payment);
    pCapital.textContent = fmtMoney(principal);
    pInterets.textContent = fmtMoney(totalInterest);
    pTotal.textContent = fmtMoney(totalPaid);

    const pctCapital = totalPaid > 0 ? (principal / totalPaid) * 100 : 50;
    pDonut.style.setProperty("--p", pctCapital.toFixed(1));
  }
  [pMontant, pTaux, pAmort, pFreq].forEach((el) => el.addEventListener("input", updatePaymentCalc));
  updatePaymentCalc();

  /* ---------- Calc 2: Capacité d'emprunt ---------- */
  const cRevenu = $("#cRevenu"), cDettes = $("#cDettes"), cMiseFonds = $("#cMiseFonds"), cTaux = $("#cTaux");
  const cAmort = $("#cAmort"), cAmortVal = $("#cAmortVal");
  const cPrixMax = $("#cPrixMax"), cHypoMax = $("#cHypoMax"), cTauxQual = $("#cTauxQual");

  function updateCapacityCalc() {
    const revenuAnnuel = parseFloat(cRevenu.value) || 0;
    const dettesMensuelles = parseFloat(cDettes.value) || 0;
    const miseFonds = parseFloat(cMiseFonds.value) || 0;
    const tauxContractuel = parseFloat(cTaux.value) || 0;
    const amortAnnees = parseInt(cAmort.value, 10);
    if (cAmortVal) cAmortVal.textContent = `${amortAnnees} ans`;

    const tauxQualification = Math.max(tauxContractuel + 2, 5.25);
    cTauxQual.textContent = `${tauxQualification.toFixed(2)} %`;

    const revenuMensuel = revenuAnnuel / 12;
    const estimationTaxesChauffage = 250; // estimation forfaitaire simplifiée
    const capaciteTDS = revenuMensuel * 0.44 - dettesMensuelles - estimationTaxesChauffage;
    const capaciteGDS = revenuMensuel * 0.39 - estimationTaxesChauffage;
    const paiementMaxMensuel = Math.max(Math.min(capaciteTDS, capaciteGDS), 0);

    const hypoMax = maxPrincipalFromPayment(paiementMaxMensuel, tauxQualification, amortAnnees, 12);
    const prixMax = hypoMax + miseFonds;

    cHypoMax.textContent = fmtMoney(hypoMax);
    cPrixMax.textContent = fmtMoney(prixMax);
  }
  [cRevenu, cDettes, cMiseFonds, cTaux, cAmort].forEach((el) => el.addEventListener("input", updateCapacityCalc));
  updateCapacityCalc();

  /* ---------- Calc 3: Économies au renouvellement ---------- */
  const sSolde = $("#sSolde"), sTauxActuel = $("#sTauxActuel"), sNouveauTaux = $("#sNouveauTaux"), sAnnees = $("#sAnnees"), sAnneesVal = $("#sAnneesVal");
  const sEconomieMensuelle = $("#sEconomieMensuelle"), sAncienPaiement = $("#sAncienPaiement"), sNouveauPaiement = $("#sNouveauPaiement"), sEconomieTotale = $("#sEconomieTotale");

  function updateSavingsCalc() {
    const solde = parseFloat(sSolde.value) || 0;
    const tauxActuel = parseFloat(sTauxActuel.value) || 0;
    const nouveauTaux = parseFloat(sNouveauTaux.value) || 0;
    const annees = parseInt(sAnnees.value, 10);
    sAnneesVal.textContent = `${annees} ans`;

    const ancienPaiement = paymentAmount(solde, tauxActuel, annees, 12);
    const nouveauPaiement = paymentAmount(solde, nouveauTaux, annees, 12);
    const economieMensuelle = Math.max(ancienPaiement - nouveauPaiement, 0);
    const economieTotale = economieMensuelle * annees * 12;

    sAncienPaiement.textContent = fmtMoney(ancienPaiement);
    sNouveauPaiement.textContent = fmtMoney(nouveauPaiement);
    sEconomieMensuelle.textContent = fmtMoney(economieMensuelle);
    sEconomieTotale.textContent = fmtMoney(economieTotale);
  }
  [sSolde, sTauxActuel, sNouveauTaux, sAnnees].forEach((el) => el.addEventListener("input", updateSavingsCalc));
  updateSavingsCalc();

  /* ---------- Calc 4: Financement commercial ---------- */
  const ktTypeImmeuble = $("#ktTypeImmeuble");
  const ktModeButtons = $$(".subtoggle-btn[data-commercial-mode]");
  const ktFieldGroups = $$("[data-commercial-fields]");
  const ktPrixAchat = $("#ktPrixAchat"), ktMiseFonds = $("#ktMiseFonds");
  const ktValeurActuelle = $("#ktValeurActuelle"), ktSoldeActuel = $("#ktSoldeActuel");
  const ktTaux = $("#ktTaux"), ktAmort = $("#ktAmort"), ktAmortVal = $("#ktAmortVal");
  const ktResultLabel = $("#ktResultLabel"), ktResultValue = $("#ktResultValue");
  const ktLegendRefinance = $("#ktLegendRefinance"), ktValeurMax = $("#ktValeurMax"), ktSoldeAffiche = $("#ktSoldeAffiche"), ktEquiteDispo = $("#ktEquiteDispo");
  const aphSelectNote = $("#aphSelectNote");
  let ktMode = "achat";
  const LTV_COMMERCIAL = 0.75;

  function updateAphNote() {
    if (aphSelectNote) aphSelectNote.hidden = ktTypeImmeuble.value !== "multi";
  }

  function updateCommercialCalc() {
    const taux = parseFloat(ktTaux.value) || 0;
    const amort = parseInt(ktAmort.value, 10);
    ktAmortVal.textContent = `${amort} ans`;

    if (ktMode === "achat") {
      const prix = parseFloat(ktPrixAchat.value) || 0;
      const mise = parseFloat(ktMiseFonds.value) || 0;
      const pret = Math.max(prix - mise, 0);
      const paiement = paymentAmount(pret, taux, amort, 12);
      ktResultLabel.textContent = "Paiement mensuel estimé";
      ktResultValue.textContent = fmtMoney(paiement);
      ktLegendRefinance.hidden = true;
    } else {
      const valeur = parseFloat(ktValeurActuelle.value) || 0;
      const solde = parseFloat(ktSoldeActuel.value) || 0;
      const valeurMax = valeur * LTV_COMMERCIAL;
      const equite = Math.max(valeurMax - solde, 0);
      const paiement = paymentAmount(solde, taux, amort, 12);
      ktResultLabel.textContent = "Nouveau paiement mensuel estimé (solde actuel)";
      ktResultValue.textContent = fmtMoney(paiement);
      ktValeurMax.textContent = fmtMoney(valeurMax);
      ktSoldeAffiche.textContent = fmtMoney(solde);
      ktEquiteDispo.textContent = fmtMoney(equite);
      ktLegendRefinance.hidden = false;
    }
  }

  ktModeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      ktMode = btn.dataset.commercialMode;
      ktModeButtons.forEach((b) => { b.classList.toggle("active", b === btn); b.setAttribute("aria-pressed", String(b === btn)); });
      ktFieldGroups.forEach((g) => { g.hidden = g.dataset.commercialFields !== ktMode; });
      updateCommercialCalc();
    });
  });

  ktTypeImmeuble.addEventListener("change", updateAphNote);
  [ktPrixAchat, ktMiseFonds, ktValeurActuelle, ktSoldeActuel, ktTaux, ktAmort].forEach((el) => el.addEventListener("input", updateCommercialCalc));
  updateAphNote();
  updateCommercialCalc();

  /* ---------- Multi-step "soumission" wizard ---------- */
  const wizardWidget = $("#wizardWidget");
  const scenarioForm = $("#scenarioForm");
  const wizardProgressBar = $("#wizardProgressBar");
  const wizardStepCount = $("#wizardStepCount");
  const wizardBack = $("#wizardBack");
  const wizardNext = $("#wizardNext");
  const wizardNav = wizardWidget ? $(".wizard-nav", wizardWidget) : null;
  const wizardSteps = wizardWidget ? $$(".wizard-step", wizardWidget) : [];
  const CONTACT_STEPS = ["contact-nom", "contact-telephone", "contact-courriel"];

  /* ---------- Pont vers Velocity: webhooks Zapier + message post-réservation ---------- */
  const BRIDGE_WEBHOOK_FORM_COMPLETE = "https://hooks.zapier.com/hooks/catch/7773571/4t4kzmg/";
  const BRIDGE_WEBHOOK_BOOKING_CONFIRMED = "https://hooks.zapier.com/hooks/catch/7773571/4t4fh2r/";
  // Calendrier de Kelto dans GoHighLevel, partagé avec les pages de campagne.
  const GHL_CALENDAR_ID = "UGlrZg3Bd1VmmlT0fSW7";
  const GHL_BOOKING_BASE = "https://api.leadconnectorhq.com/widget/booking/";
  const GHL_EMBED_SCRIPT = "https://link.msgsndr.com/js/form_embed.js";
  const GHL_ORIGINS = ["leadconnectorhq.com", "msgsndr.com"];
  function sendBridgeWebhook(url, data) {
    try {
      const params = new URLSearchParams(data);
      fetch(url, { method: "POST", mode: "no-cors", body: params }).catch(() => {});
    } catch (e) {
      /* fire-and-forget: never block the UI on a webhook failure */
    }
  }
  function showPostBookingMessage() {
    const calEmbedEl = $("#calEmbed");
    const msgEl = $("#postBookingMessage");
    if (calEmbedEl) calEmbedEl.hidden = true;
    if (msgEl) msgEl.hidden = false;
  }
  const postBookingDismiss = $("#postBookingDismiss");
  if (postBookingDismiss) {
    postBookingDismiss.addEventListener("click", () => {
      const msgEl = $("#postBookingMessage");
      if (msgEl) msgEl.hidden = true;
    });
  }
  let wizardScenario = null;
  let wizardSequence = [];
  let wizardIndex = 0;
  let calInitialized = false;
  let bookingHandled = false;

  // Étapes additionnelles par scénario (au-delà des 4 champs de base) — permet un nombre
  // d'étapes variable selon le scénario (ex. cote de crédit ajoutée partout, délai et
  // valeur estimée ajoutés seulement à certains scénarios).
  const SCENARIO_EXTRA_STEPS = {
    new: ["new-5", "new-6"],
    renewal: ["renewal-5", "renewal-6"],
    refinance: ["refinance-5"],
    private: ["private-5"],
    alternative: ["alternative-5"],
    commercial: ["commercial-5"],
  };
  function stepsForScenario(key) {
    const extra = SCENARIO_EXTRA_STEPS[key] || [];
    return [`${key}-1`, `${key}-2`, `${key}-3`, `${key}-4`, ...extra, ...CONTACT_STEPS, "booking"];
  }
  function getWizardStep(key) {
    return wizardSteps.find((el) => el.dataset.step === key);
  }
  function updateWizardProgress(key) {
    // Le nombre total d'étapes varie maintenant selon le scénario choisi (voir
    // SCENARIO_EXTRA_STEPS) ; on le calcule donc dynamiquement plutôt que d'utiliser
    // une constante fixe. 10 est une valeur d'affichage raisonnable avant que le
    // scénario ne soit choisi (wizardSequence encore vide).
    const totalSteps = wizardSequence.length ? wizardSequence.length + 1 : 10;
    const idx = key === "scenario" ? 0 : wizardSequence.indexOf(key) + 1;
    const pct = (idx / (totalSteps - 1)) * 100;
    if (wizardProgressBar) wizardProgressBar.style.width = pct + "%";
    if (wizardStepCount) wizardStepCount.textContent = `Étape ${idx + 1} sur ${totalSteps}`;
  }
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }
  // Lit directement dans le DOM les questions (texte du <label>) et réponses
  // (valeur du champ) des étapes réellement parcourues par le lead, dans l'ordre.
  // Source unique de vérité : aucune liste de champs à maintenir séparément en JS —
  // tout nouveau champ ajouté au HTML du wizard apparaît automatiquement ici.
  function collectStepAnswers() {
    const answers = [];
    const steps = wizardSequence.filter((s) => s !== "booking");
    for (const step of steps) {
      const stepEl = getWizardStep(step);
      if (!stepEl) continue;
      const labelEl = $("label", stepEl);
      if (!labelEl) continue;
      const fieldEl = $("input, select, textarea", labelEl);
      if (!fieldEl || !fieldEl.value) continue;
      let question = "";
      for (const node of labelEl.childNodes) {
        if (node === fieldEl) break;
        if (node.nodeType === Node.TEXT_NODE) question += node.textContent;
      }
      question = question.trim();
      let answer = fieldEl.value;
      if (fieldEl.tagName === "SELECT") {
        const opt = fieldEl.options[fieldEl.selectedIndex];
        answer = (opt && opt.textContent) || fieldEl.value;
      }
      answer = String(answer).trim();
      if (!question || !answer) continue;
      answers.push({ question, answer });
    }
    return answers;
  }
  function buildDetailsHtmlTable(answers) {
    if (!answers.length) return "";
    const rows = answers
      .map(
        (a) =>
          `<tr><td style="padding:6px 12px;border:1px solid #ddd;background:#f5f5f5;font-weight:bold;">${escapeHtml(a.question)}</td><td style="padding:6px 12px;border:1px solid #ddd;">${escapeHtml(a.answer)}</td></tr>`
      )
      .join("");
    return `<table style="border-collapse:collapse;width:100%;font-family:Arial,sans-serif;font-size:14px;">${rows}</table>`;
  }
  function initCalEmbed() {
    if (calInitialized || !scenarioForm) return;
    calInitialized = true;
    const formData = new FormData(scenarioForm);
    const nom = formData.get("nom") || "";
    const courriel = formData.get("courriel") || "";
    const telephone = formData.get("telephone") || "";
    // Important : on construit les notes à partir de collectStepAnswers() (qui ne lit que
    // les étapes du scénario réellement choisi), et non depuis new FormData(scenarioForm)
    // directement — le formulaire contient TOUJOURS les champs des 6 scénarios en même
    // temps dans le DOM (seuls les non-actifs sont masqués visuellement), donc un FormData
    // brut renverrait aussi les valeurs par défaut des <select> des scénarios non choisis.
    const answers = collectStepAnswers();
    const noteParts = [];
    if (wizardScenario) noteParts.push("Scénario: " + wizardScenario);
    const CONTACT_QUESTIONS = ["Nom complet", "Téléphone", "Courriel"];
    for (const a of answers) {
      if (CONTACT_QUESTIONS.includes(a.question)) continue;
      noteParts.push(`${a.question}: ${a.answer}`);
    }
    const detailsHtml = buildDetailsHtmlTable(answers);
    const bridgeLeadData = { nom, telephone, courriel, scenario: wizardScenario || "", notes: noteParts.join(" | "), detailsHtml };

    // Pixel Meta de Kelto (kelto-meta-pixel.js) : l'événement « Lead » n'est envoyé que si le visiteur a
    // accepté les témoins. Dans tous les cas, on transmet au CRM le statut du consentement et, s'il est
    // accordé, l'identifiant de déduplication + fbp/fbc pour que le relais serveur envoie le même événement.
    // Aucun renseignement financier n'est envoyé à Meta : seulement le nom de l'événement.
    const metaEventIds = {};
    const metaFields = (eventKey) => {
      const km = window.keltoMeta;
      if (!km) return {};
      const ids = km.ids();
      const f = { meta_consent: ids.consent };
      if (eventKey) f[eventKey] = metaEventIds[eventKey] || "";
      if (ids.consent === "granted") {
        f.meta_fbp = ids.fbp; f.meta_fbc = ids.fbc; f.meta_page_url = ids.page_url; f.meta_user_agent = ids.user_agent;
      }
      return f;
    };
    if (window.keltoMeta) metaEventIds.meta_event_id = window.keltoMeta.track("Lead");
    Object.assign(bridgeLeadData, metaFields("meta_event_id"));

    // Le formulaire vient d'être complété (le lead atteint l'étape de réservation) —
    // on avertit Zapier/GoHighLevel pour déclencher le courriel d'invitation.
    sendBridgeWebhook(BRIDGE_WEBHOOK_FORM_COMPLETE, bridgeLeadData);

    // Calendrier de Kelto dans GoHighLevel — le même que celui des pages de campagne
    // (/renouvellement, /consolidation, /refus-bancaire, /merci), pour n'avoir qu'un seul
    // calendrier et une seule source de rendez-vous.
    // Le widget pré-remplit first_name / last_name / email / phone par l'URL ; il n'accepte
    // pas de note, mais les réponses du questionnaire partent déjà au CRM par le webhook
    // BRIDGE_WEBHOOK_FORM_COMPLETE ci-dessus.
    const nomMots = String(nom).trim().split(/\s+/).filter(Boolean);
    const prenom = nomMots.shift() || "";
    const nomFamille = nomMots.join(" ");
    const calParams = new URLSearchParams({ lang: "fr" });
    if (prenom) calParams.set("first_name", prenom);
    if (nomFamille) calParams.set("last_name", nomFamille);
    if (courriel) calParams.set("email", courriel);
    if (telephone) calParams.set("phone", telephone);

    const calHost = $("#calEmbed");
    if (calHost) {
      const frame = document.createElement("iframe");
      frame.src = GHL_BOOKING_BASE + GHL_CALENDAR_ID + "?" + calParams.toString();
      frame.id = GHL_CALENDAR_ID + "_site";
      frame.title = "Calendrier de réservation de Kelto";
      frame.setAttribute("scrolling", "no");
      frame.loading = "lazy";
      calHost.textContent = "";
      calHost.appendChild(frame);
    }
    // Script officiel de GoHighLevel : ajuste la hauteur de l'iframe et relaie ses événements.
    if (!document.querySelector('script[src="' + GHL_EMBED_SCRIPT + '"]')) {
      const gs = document.createElement("script");
      gs.src = GHL_EMBED_SCRIPT;
      gs.async = true;
      document.body.appendChild(gs);
    }

    // Rendez-vous confirmé : GoHighLevel prévient la page parente par postMessage.
    // On n'utilise aucune donnée du message, seulement son nom, puis on réutilise les
    // informations déjà collectées sur la page.
    window.addEventListener("message", function (ev) {
      let origine = "";
      try { origine = new URL(ev.origin).hostname; } catch (e) { return; }
      if (!GHL_ORIGINS.some((h) => origine === h || origine.endsWith("." + h))) return;
      const charge = ev.data;
      const nomEvt = Array.isArray(charge) ? charge[0] : charge && charge.type;
      if (nomEvt !== "msgsndr-booking-complete" || bookingHandled) return;
      bookingHandled = true;
      // On avertit Zapier/GoHighLevel pour déclencher le second courriel, et on affiche
      // le message de conversion sur place.
      if (window.keltoMeta) metaEventIds.meta_schedule_event_id = window.keltoMeta.track("Schedule");
      sendBridgeWebhook(BRIDGE_WEBHOOK_BOOKING_CONFIRMED, Object.assign({}, bridgeLeadData, metaFields("meta_schedule_event_id")));
      showPostBookingMessage();
    });
  }
  /* ---------- Suivi des abandons dans le questionnaire ----------
     Un événement personnalisé par étape atteinte, une seule fois par visite, pour voir
     à quelle question les visiteurs décrochent. Aucune réponse, aucun montant, aucun
     renseignement personnel et aucun scénario n'est transmis : seulement le rang de
     l'étape, ou son rôle pour les trois étapes de coordonnées. */
  const WIZARD_STEP_EVENTS = {
    "contact-nom": "KeltoContactNom",
    "contact-telephone": "KeltoContactTel",
    "contact-courriel": "KeltoContactCourriel",
  };
  const wizardStepsSeen = new Set();
  function wizardStepEventName(key) {
    if (WIZARD_STEP_EVENTS[key]) return WIZARD_STEP_EVENTS[key];
    const m = /-(\d+)$/.exec(String(key));
    return m ? "KeltoEtape" + String(m[1]).padStart(2, "0") : "";
  }
  function trackWizardStep(key) {
    // L'affichage initial de l'écran « scénario » n'est pas une étape franchie :
    // wizardSequence est encore vide, donc rien n'est envoyé avant un vrai choix.
    // L'étape « booking » n'est pas suivie ici : l'événement Lead la couvre déjà.
    if (!wizardSequence.length || wizardSequence.indexOf(key) < 0) return;
    const nom = wizardStepEventName(key);
    if (!nom || wizardStepsSeen.has(nom)) return;
    wizardStepsSeen.add(nom);
    const km = window.keltoMeta;
    if (km && km.trackCustom) km.trackCustom(nom);
  }
  function showWizardStep(key) {
    wizardSteps.forEach((el) => el.classList.remove("active"));
    const el = getWizardStep(key);
    if (el) el.classList.add("active");
    const isScenario = key === "scenario";
    const isBooking = key === "booking";
    if (wizardNav) wizardNav.style.display = isScenario ? "none" : "flex";
    if (wizardNext) wizardNext.style.display = isBooking ? "none" : "inline-flex";
    if (wizardBack) wizardBack.style.display = isScenario ? "none" : "inline-flex";
    updateWizardProgress(key);
    trackWizardStep(key);
    if (isBooking) initCalEmbed();
  }
  function currentWizardStepKey() {
    return wizardSequence.length ? wizardSequence[wizardIndex] : "scenario";
  }
  function goToScenario(key) {
    wizardScenario = key;
    wizardSequence = stepsForScenario(key);
    wizardIndex = 0;
    const heroScenarioEl = $("#heroScenario");
    if (heroScenarioEl) heroScenarioEl.value = key;
    if (wizardWidget) document.getElementById("soumission").scrollIntoView({ behavior: "smooth" });
    showWizardStep(wizardSequence[0]);
  }
  function validateWizardStep(key) {
    const el = getWizardStep(key);
    if (!el) return true;
    const input = $("input[required], select[required]", el);
    if (input && !input.value) {
      input.focus();
      input.reportValidity && input.reportValidity();
      return false;
    }
    return true;
  }
  if (wizardWidget) {
    $$(".wizard-choice", wizardWidget).forEach((btn) => {
      btn.addEventListener("click", () => goToScenario(btn.dataset.scenarioChoice));
    });
    if (wizardNext) {
      wizardNext.addEventListener("click", () => {
        const key = currentWizardStepKey();
        if (key === "scenario" || !wizardSequence.length) return;
        if (!validateWizardStep(key)) return;
        if (wizardIndex < wizardSequence.length - 1) {
          wizardIndex++;
          showWizardStep(wizardSequence[wizardIndex]);
          wizardWidget.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    }
    if (wizardBack) {
      wizardBack.addEventListener("click", () => {
        if (wizardIndex <= 0) {
          showWizardStep("scenario");
        } else {
          wizardIndex--;
          showWizardStep(wizardSequence[wizardIndex]);
        }
        wizardWidget.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    wizardWidget.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.tagName === "INPUT") {
        e.preventDefault();
        wizardNext && wizardNext.click();
      }
    });
    showWizardStep("scenario");
  }

  // Deep-link from service cards straight into the matching scenario's wizard steps
  $$("[data-scenario-link]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      goToScenario(link.dataset.scenarioLink);
    });
  });

  /* ---------- Hero quick form → jumps straight into the matching wizard scenario ---------- */
  const heroForm = $("#heroForm");
  heroForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const scenarioKey = $("#heroScenario").value;
    goToScenario(scenarioKey);
    const phoneField = $('#scenarioForm input[name="telephone"]');
    if (phoneField) phoneField.value = $("#heroForm input[name='phone']").value;
  });

  /* ---------- FAQ accordion ---------- */
  $$(".faq-item").forEach((item) => {
    const btn = $(".faq-question", item);
    btn.addEventListener("click", () => {
      const isOpen = item.classList.contains("open");
      $$(".faq-item").forEach((other) => { other.classList.remove("open"); $(".faq-question", other).setAttribute("aria-expanded", "false"); });
      if (!isOpen) {
        item.classList.add("open");
        btn.setAttribute("aria-expanded", "true");
      }
    });
  });

  /* ---------- Hero particle canvas (cursor-reactive) ---------- */
  (() => {
    const canvas = $("#heroCanvas");
    const hero = $(".hero");
    if (!canvas || !hero || !canvas.getContext) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    let width, height, particles = [];
    const mouse = { x: null, y: null, active: false };
    let running = false, rafId = null;

    const PARTICLE_COUNT = 95;
    const MAX_LINK_DIST = 155;
    const MOUSE_RADIUS = 220;

    function resize() {
      width = canvas.width = hero.offsetWidth;
      height = canvas.height = hero.offsetHeight;
    }

    function initParticles() {
      particles = Array.from({ length: PARTICLE_COUNT }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 1.6 + 0.6,
      }));
    }

    function step() {
      ctx.clearRect(0, 0, width, height);

      if (mouse.active) {
        const glow = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 240);
        glow.addColorStop(0, "rgba(255, 255, 255, 0.14)");
        glow.addColorStop(0.5, "rgba(255, 255, 255, 0.05)");
        glow.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
      }

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        let brightness = 0.92;
        if (mouse.active) {
          const dx = p.x - mouse.x, dy = p.y - mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < MOUSE_RADIUS && dist > 0.01) {
            const force = (MOUSE_RADIUS - dist) / MOUSE_RADIUS;
            p.x += (dx / dist) * force * 2.2;
            p.y += (dy / dist) * force * 2.2;
            brightness = 0.92 + force * 0.3;
          }
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(30, 172, 218, ${brightness})`;
        ctx.fill();
      });

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i], b = particles[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < MAX_LINK_DIST) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(30, 172, 218, ${0.38 * (1 - dist / MAX_LINK_DIST)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      if (running) rafId = requestAnimationFrame(step);
    }

    function start() {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(step);
    }
    function stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
    }

    resize();
    initParticles();

    window.addEventListener("resize", () => { resize(); initParticles(); });
    hero.addEventListener("mousemove", (e) => {
      const rect = hero.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.active = true;
    });
    hero.addEventListener("mouseleave", () => { mouse.active = false; });

    if ("IntersectionObserver" in window) {
      const ioHero = new IntersectionObserver((entries) => {
        entries.forEach((entry) => { entry.isIntersecting ? start() : stop(); });
      }, { threshold: 0 });
      ioHero.observe(hero);
    } else {
      start();
    }
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else if (hero.getBoundingClientRect().top < window.innerHeight) start();
    });
  })();

  /* ---------- VSL video (YouTube facade, click-to-load) ---------- */
  const vslFacade = $("#ctaVslFacade");
  if (vslFacade) {
    vslFacade.addEventListener("click", () => {
      const id = vslFacade.getAttribute("data-yt-id");
      const iframe = document.createElement("iframe");
      iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
      iframe.title = "Vidéo Kelto";
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.allowFullscreen = true;
      iframe.loading = "lazy";
      vslFacade.replaceWith(iframe);
    }, { once: true });
  }
})();
