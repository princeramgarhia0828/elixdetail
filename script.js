document.addEventListener("DOMContentLoaded", () => {
    "use strict";
    const $ = s => document.querySelector(s);
    const $$ = s => document.querySelectorAll(s);

    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") {
        setTimeout(() => { document.body.classList.remove("loading"); }, 500);
        return;
    }

    gsap.registerPlugin(ScrollTrigger, ScrollSmoother, Flip, SplitText);

    /* ===== 1. SCROLL SMOOTHER INIT ===== */
    const smoother = ScrollSmoother.create({
        wrapper: "#smooth-wrapper",
        content: "#smooth-content",
        smooth: 1.5,
        normalizeScroll: true,
        ignoreMobileResize: true,
        effects: true
    });

    gsap.to(".progress i", { scaleX: 1, ease: "none", scrollTrigger: { start: "top top", end: "max", scrub: 0.1 } });

    /* ===== 2. IMAGE SEQUENCE HERO LOGIC (Conflict Fixed) ===== */
    const heroSection = $("#hero-scrub-section");
    const canvas = $("#hero-canvas");
    
    // Configurations
    const frameCount = 300;
    const frameUrl = (i) => `https://raw.githubusercontent.com/duthiljean/ferrari-hero-demo/main/${String(i + 1).padStart(4, "0")}.webp`;
    
    let images = [];
    let canvasAspect = 16 / 9;
    let framesOk = true;
    let lastDrawnIndex = -1;
    let isSequenceReady = false;

    const card = $("#hero-scrub-card");
    const titleTop = $("#hero-title-top");
    const titleBottom = $("#hero-title-bottom");

    function initHeroSequence() {
        if (!heroSection || !canvas) return;
        const ctx = canvas.getContext("2d");

        loadSequenceImages(() => {
            isSequenceReady = true;
            setupHeroAnimations(ctx);
        });
    }

    function loadSequenceImages(onFirstFrameReady) {
        let errored = 0;
        const onFirstReady = (img) => {
            if (canvas && img.naturalWidth && img.naturalHeight) {
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                canvasAspect = img.naturalWidth / img.naturalHeight;
                canvas.getContext("2d").drawImage(img, 0, 0);
                lastDrawnIndex = 0;
                canvas.classList.add('ready');
                setCardDimensions();
            }
            onFirstFrameReady();
        };

        const loadOne = (i) => {
            const img = new window.Image();
            img.decoding = "async";
            if (i < 4) img.fetchPriority = "high";
            img.onerror = () => { errored++; if (errored >= 5) framesOk = false; };
            if (i === 0) img.onload = () => onFirstReady(img);
            img.src = frameUrl(i);
            images[i] = img;
        };

        const INITIAL = Math.min(20, frameCount);
        for (let i = 0; i < INITIAL; i++) loadOne(i);

        let cursor = INITIAL;
        const BATCH = 20;
        const loadNext = () => {
            const end = Math.min(frameCount, cursor + BATCH);
            for (let i = cursor; i < end; i++) loadOne(i);
            cursor = end;
            if (cursor < frameCount) setTimeout(loadNext, 80);
        };
        setTimeout(loadNext, 200);
    }

    function setCardDimensions() {
        if(!card) return;
        card.style.width = `min(80vw, calc(45svh * ${canvasAspect}))`;
        card.style.height = `min(45svh, 80vw / ${canvasAspect})`;
        card.style.aspectRatio = canvasAspect;
    }

    function setupHeroAnimations(ctx) {
        if (!framesOk) return;
        
        const getImmerseScale = () => {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const baseW = Math.min(vw * 0.80, vh * 0.45 * canvasAspect);
            const baseH = Math.min(vh * 0.45, (vw * 0.80) / canvasAspect);
            if (baseW <= 0 || baseH <= 0) return 1.5;
            return Math.max(vw / baseW, vh / baseH) * 1.05; 
        };

        const drawFrame = (index) => {
            if (!ctx) return;
            let useIdx = index;
            if (!images[useIdx] || !images[useIdx].complete) {
                let found = -1;
                for (let d = 1; d < frameCount; d++) {
                    if (useIdx - d >= 0 && images[useIdx - d]?.complete) { found = useIdx - d; break; }
                    if (useIdx + d < frameCount && images[useIdx + d]?.complete) { found = useIdx + d; break; }
                }
                if (found === -1) return;
                useIdx = found;
            }
            if (lastDrawnIndex === useIdx) return;
            ctx.drawImage(images[useIdx], 0, 0, canvas.width, canvas.height);
            lastDrawnIndex = useIdx;
        };

        // FIXED: Using fromTo explicitly prevents GSAP from hiding the text on load.
        gsap.set(card, { transformOrigin: "50% 50%" });
        
        const entryTl = gsap.timeline({ delay: 0.2 });
        entryTl.fromTo(card, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 1.1, ease: "power3.out" }, 0.35)
               .fromTo(titleTop, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1, ease: "expo.out" }, 0.5)
               .fromTo(titleBottom, { opacity: 0, y: -40 }, { opacity: 1, y: 0, duration: 1, ease: "expo.out" }, 0.62);

        // ONE ScrollTrigger controlling the Hero scrub natively mapped to the 220vh container
        const master = gsap.timeline({
            scrollTrigger: {
                trigger: heroSection,
                start: "top top",
                end: "bottom bottom", 
                pin: "#hero-scrub-pin",
                scrub: 0.4,
                invalidateOnRefresh: true,
                onUpdate: (self) => {
                    const p = self.progress;
                    const mapped = gsap.utils.clamp(0, 1, (p - 0.15) / 0.63);
                    const frameIdx = Math.min(frameCount - 1, Math.floor(mapped * frameCount));
                    drawFrame(frameIdx);
                }
            }
        });

        // FIXED: immediateRender: false ensures this doesn't conflict with entryTl during initialization
        master.fromTo(card, { scale: 1 }, { scale: 1.15, ease: "power2.out", duration: 0.2, immediateRender: false }, 0)
              .fromTo(titleTop, { x: 0, opacity: 1 }, { x: () => window.innerWidth < 768 ? "-70vw" : "-60vw", opacity: 0, ease: "power2.inOut", duration: 0.2, immediateRender: false }, 0)
              .fromTo(titleBottom, { x: 0, opacity: 1 }, { x: () => window.innerWidth < 768 ? "70vw" : "60vw", opacity: 0, ease: "power2.inOut", duration: 0.2, immediateRender: false }, 0)
              .to(card, { scale: getImmerseScale, ease: "power2.inOut", duration: 0.6 }, 0.2)
              .to(card, { scale: getImmerseScale, duration: 0.2 }, 0.8);
    }

    initHeroSequence();

    /* ===== 3. PREMIUM PRELOADER ANIMATION ===== */
    const loadCounter = document.getElementById("load-counter");
    const loadBar = $(".loader-progress i");
    let progressObj = { val: 0 };
    
    gsap.to(progressObj, {
        val: 100,
        duration: 2.2, 
        ease: "power2.inOut",
        onUpdate: function() {
            if (loadCounter) loadCounter.innerHTML = Math.floor(progressObj.val).toString().padStart(2, '0');
            if (loadBar) loadBar.style.transform = `scaleX(${progressObj.val / 100})`;
        },
        onComplete: function() {
            gsap.to("#loader", {
                yPercent: -100,
                duration: 1.2,
                ease: "expo.inOut",
                onComplete: () => {
                    document.body.classList.remove("loading");
                    if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
                }
            });
        }
    });

    setTimeout(() => { 
        if(document.body.classList.contains("loading")) {
            document.body.classList.remove("loading");
            $("#loader").style.display = "none";
        }
    }, 4500);

    /* ===== 4. HORIZONTAL CONTAINER TEXT ANIMATION ===== */
    let wrapper = $(".Horizontal");
    let text = $(".Horizontal__text");
    if (wrapper && text && typeof SplitText !== "undefined") {
        let split = new SplitText(".Horizontal__text", { type: "chars, words" });
        const scrollTween = gsap.to(text, {
            xPercent: -100, ease: "none",
            scrollTrigger: { trigger: wrapper, pin: true, end: "+=3500px", scrub: 1 }
        });
        split.chars.forEach((char) => {
            gsap.from(char, {
                yPercent: "random(-100, 100)", rotation: "random(-20, 20)", opacity: 0, ease: "back.out(1.2)",
                scrollTrigger: { trigger: char, containerAnimation: scrollTween, start: "left 95%", end: "left 35%", scrub: 1 }
            });
        });
    }

    /* ===== 5. BENTO FLIP GALLERY ===== */
    let flipCtx;
    const createBentoTween = () => {
        let galleryElement = $("#gallery-8");
        if (!galleryElement || typeof Flip === "undefined") return;
        let galleryItems = galleryElement.querySelectorAll(".gallery__item");
        
        if (flipCtx) flipCtx.revert();
        galleryElement.classList.remove("gallery--final");

        flipCtx = gsap.context(() => {
            galleryElement.classList.add("gallery--final");
            const flipState = Flip.getState(galleryItems);
            galleryElement.classList.remove("gallery--final");

            const flip = Flip.to(flipState, { simple: true, ease: "expoScale(1, 5)" });
            const tl = gsap.timeline({
                scrollTrigger: {
                    trigger: galleryElement,
                    start: "center center",
                    end: "+=120%", 
                    scrub: true,
                    pin: galleryElement.parentNode,
                }
            });
            tl.add(flip);
            return () => gsap.set(galleryItems, { clearProps: "all" });
        });
    };
    createBentoTween();
    window.addEventListener("resize", () => {
        createBentoTween();
        if(isSequenceReady) setCardDimensions();
    });

    /* ===== 6. HORIZONTAL STRIP GALLERY ===== */
    if ($("#portfolio")) {
        const horizontalSections = gsap.utils.toArray(".horiz-gallery-wrapper");
        horizontalSections.forEach(function (sec) {
            const pinWrap = sec.querySelector(".horiz-gallery-strip");
            let pinWrapWidth, horizontalScrollLength;
            
            function refreshStrip() {
                pinWrapWidth = pinWrap.scrollWidth;
                horizontalScrollLength = pinWrapWidth - window.innerWidth;
            }
            refreshStrip();
            
            gsap.to(pinWrap, {
                x: () => -horizontalScrollLength,
                ease: "none",
                scrollTrigger: { scrub: true, trigger: sec, pin: sec, start: "center center", end: () => `+=${pinWrapWidth}`, invalidateOnRefresh: true }
            });
            ScrollTrigger.addEventListener("refreshInit", refreshStrip);
        });
    }

    /* ===== 7. EXISTING SITE ANIMATIONS ===== */
    $$(".car img").forEach(img => {
        gsap.fromTo(img, { scale: 1.1, yPercent: -5 }, { scale: 1.02, yPercent: 5, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: 1 } });
    });

    gsap.from(".num-row>div", { y: 50, opacity: 0, stagger: .08, ease: "none", scrollTrigger: { trigger: ".num-row", start: "top 85%", end: "top 55%", scrub: 1 } });
    
    $$(".story img").forEach(img => {
        gsap.fromTo(img, { yPercent: -7, scale: 1.08 }, { yPercent: 7, scale: 1.02, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: 1 } });
    });

    gsap.from(".list a", { x: -40, opacity: .2, stagger: .08, ease: "none", scrollTrigger: { trigger: ".list", start: "top 85%", end: "bottom 65%", scrub: 1 } });
    gsap.to(".final-bg", { scale: 1.12, yPercent: 7, ease: "none", scrollTrigger: { trigger: ".final", start: "top top", end: "bottom top", scrub: 1 } });

    if ($(".sequence")) {
        const seqTL = gsap.timeline({ scrollTrigger: { trigger: ".sequence", start: "top top", end: "bottom bottom", scrub: 1.1, pin: ".pin" } });
        seqTL.to(".machine", { scale: 1.2, x: "-7vw", duration: 1.1, ease: "power2.inOut" })
             .to(".seq-copy", { x: "-20vw", opacity: 0, duration: .6 }, "<")
             .to(".glass", { opacity: 0, scale: 1.05, duration: .45 })
             .to(".window", { opacity: 1, scale: 1, clipPath: "polygon(2% 2%,98% 0%,100% 98%,0% 100%)", duration: 1, ease: "power3.out" })
             .to(".edge", { opacity: 1, duration: .2 }, "<")
             .to(".inside", { opacity: 1, y: -10, duration: .35 }, "<")
             .to(".car-image", { scale: 1.08, opacity: .16, duration: .8, ease: "none" }, "<")
             .to(".window img", { scale: 1.5, xPercent: 4, yPercent: 4, duration: 1.1, ease: "power2.inOut" })
             .to(".window", { scale: 1.3, duration: .9, ease: "power2.in" })
             .to(".window img", { scale: 2.15, xPercent: 9, yPercent: 9, duration: 1, ease: "power2.in" })
             .to(".inside", { opacity: 0, duration: .3 }, "<");
    }

    const range = $(".ba-range"), before = $(".ba-before"), line = $(".ba-line");
    if (range && before && line) {
        const update = () => { const v = range.value; before.style.width = v + "%"; line.style.left = v + "%" };
        range.addEventListener("input", update); update();
    }

    const sound = $(".sound-toggle");
    if (sound) { sound.addEventListener("click", () => { sound.classList.toggle("on"); sound.querySelector("b").textContent = sound.classList.contains("on") ? "ON" : "OFF"; }); }

    if (matchMedia("(pointer:fine)").matches) {
        let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
        addEventListener("mousemove", e => { x = e.clientX; y = e.clientY });
        gsap.ticker.add(() => {
            cx += (x - cx) * .15; cy += (y - cy) * .15;
            const c = $(".cursor"), d = $(".dot");
            if (c) { c.style.left = cx + "px"; c.style.top = cy + "px" }
            if (d) { d.style.left = x + "px"; d.style.top = y + "px" }
        });
    }

    $$('a[href^="#"]').forEach(a => a.addEventListener("click", e => {
        const t = $(a.getAttribute("href"));
        if (t) { e.preventDefault(); smoother.scrollTo(t, true, "top top"); } 
    }));

    $(".menu")?.addEventListener("click", () => {
        const n = $(".nav nav"); if (!n) return;
        const open = n.dataset.open === "1"; n.dataset.open = open ? "0" : "1";
        n.style.display = open ? "none" : "flex"; n.style.position = "absolute"; 
        n.style.top = "68px"; n.style.right = "6vw"; n.style.flexDirection = "column"; 
        n.style.padding = "20px"; n.style.background = "rgba(5,5,5,.96)"; n.style.gap = "18px";
    });

    window.addEventListener("resize", () => { if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh(); });
});