import { gsap } from "gsap";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";

gsap.registerPlugin(ScrambleTextPlugin);

// Responsive single-tree navigation
const header = document.querySelector(".site-header");
const inner = header?.querySelector(".header-inner");
const menu = header?.querySelector("#site-menu");
const menuList = header?.querySelector(".site-menu-list");
let measureNav = null;

if (header && inner && menu && menuList) {
  let isWide = false;
  let lastCollapsedWidth = 0;

  const measure = () => {
    const headerWidth = header.getBoundingClientRect().width;
    if (!isWide && headerWidth <= lastCollapsedWidth) {
      return;
    }

    const wasOpen = menu.matches(":popover-open");
    header.classList.add("is-measuring", "is-wide");
    menu.removeAttribute("popover");

    const fits = inner.scrollWidth <= inner.clientWidth;

    if (fits) {
      isWide = true;
    } else {
      isWide = false;
      lastCollapsedWidth = headerWidth;
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      if (wasOpen) {
        menu.showPopover?.();
      }
    }

    requestAnimationFrame(() => {
      header.classList.remove("is-measuring");
    });
  };

  measureNav = measure;
  const ro = new ResizeObserver(measure);
  ro.observe(header);
  ro.observe(menuList);
  measure();

  menu.addEventListener("beforetoggle", (event) => {
    if (event.newState !== "open") return;
    const trigger = header.querySelector(".menu-button");
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const r = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    menu.style.setProperty("--menu-x", `${x}px`);
    menu.style.setProperty("--menu-y", `${y}px`);
    menu.style.setProperty("--menu-r", `${r}px`);
  });
}

// Radial View Transitions dark/light theme toggle
const toggleButtons = document.querySelectorAll("[data-theme-toggle]");
const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

const getStoredScheme = () => {
  try {
    const val = localStorage.getItem("color-scheme");
    return val === "light" || val === "dark" ? val : null;
  } catch {
    return null;
  }
};

const getSystemScheme = () => (darkQuery.matches ? "dark" : "light");

const syncThemeDOM = (stored) => {
  const effective = stored ?? getSystemScheme();
  if (colorSchemeMeta) {
    colorSchemeMeta.content = stored ?? "light dark";
  }
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.content = effective === "dark" ? "#171717" : "#DEDEDE";
  }
  document.documentElement.classList.toggle("dark", effective === "dark");
  const label = effective === "dark" ? "Switch to light theme" : "Switch to dark theme";
  toggleButtons.forEach((btn) => btn.setAttribute("aria-label", label));
};

syncThemeDOM(getStoredScheme());

darkQuery.addEventListener("change", () => {
  if (!getStoredScheme()) {
    syncThemeDOM(null);
  }
});

window.addEventListener("storage", (e) => {
  if (e.key === "color-scheme") {
    syncThemeDOM(getStoredScheme());
  }
});

toggleButtons.forEach((btn) => {
  btn.addEventListener("click", (event) => {
    const currentStored = getStoredScheme();
    const currentEffective = currentStored ?? getSystemScheme();
    const target = currentEffective === "dark" ? "light" : "dark";
    const nextStored = target === getSystemScheme() ? null : target;

    try {
      if (nextStored) {
        localStorage.setItem("color-scheme", nextStored);
      } else {
        localStorage.removeItem("color-scheme");
      }
    } catch {}

    const rect = btn.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const root = document.documentElement;
    root.style.setProperty("--vt-x", `${x}px`);
    root.style.setProperty("--vt-y", `${y}px`);
    root.style.setProperty("--vt-r", `${maxRadius}px`);

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || prefersReduced) {
      syncThemeDOM(nextStored);
      return;
    }

    document.startViewTransition(() => {
      syncThemeDOM(nextStored);
    });
  });
});

// Reveal blog post top backdrop once the main cover image is scrolled past
const postBackdrop = document.querySelector("[data-post-backdrop]");
const postHeroImage = document.querySelector("[data-post-hero-image]");

if (postBackdrop && postHeroImage) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      postBackdrop.classList.toggle("is-visible", scrolledPast);
    },
    { threshold: 0 }
  );
  observer.observe(postHeroImage);
} else if (postBackdrop) {
  const onScroll = () => {
    postBackdrop.classList.toggle("is-visible", window.scrollY > 120);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

// PhotoSwipe lightbox for gallery, collage, and body images
const collageLinks = document.querySelectorAll("[data-collage] a.gallery-link");
const galleryLinks = document.querySelectorAll("[data-pswp-gallery] a.gallery-link:not(.prose-collage-item)");

if (collageLinks.length || galleryLinks.length) {
  Promise.all([
    import("photoswipe/lightbox"),
    import("photoswipe/style.css"),
  ]).then(([{ default: PhotoSwipeLightbox }]) => {
    const createLightbox = (gallerySelector, childrenSelector) => {
      const lightbox = new PhotoSwipeLightbox({
        gallery: gallerySelector,
        children: childrenSelector,
        pswpModule: () => import("photoswipe"),
      });

      lightbox.addFilter("domItemData", (itemData, element) => {
        const img = element.querySelector("img");
        if (!img) return itemData;

        const width = Number(img.getAttribute("width")) || img.naturalWidth;
        const height = Number(img.getAttribute("height")) || img.naturalHeight;
        if (width && height) {
          itemData.width = width;
          itemData.height = height;
          itemData.w = width;
          itemData.h = height;
        }

        const srcset = img.getAttribute("srcset");
        if (srcset) {
          const candidates = srcset
            .split(",")
            .map((part) => part.trim().split(/\s+/))
            .filter(([url]) => url);
          const largest = candidates[candidates.length - 1]?.[0];
          if (largest) {
            itemData.src = largest;
            itemData.srcset = srcset;
          }
        } else if (img.currentSrc || img.src) {
          itemData.src = img.currentSrc || img.src;
        }

        itemData.thumbCropped = true;
        return itemData;
      });

      lightbox.addFilter("thumbBounds", (thumbBounds, itemData) => {
        const el = itemData.element;
        if (!el) return thumbBounds;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) {
          const overflowTile = el.closest("[data-collage]")?.querySelector("[data-collage-overflow]");
          if (overflowTile) {
            const r = overflowTile.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) {
              return { x: r.left, y: r.top + window.scrollY, w: r.width };
            }
          }
          return undefined;
        }
        return thumbBounds;
      });

      lightbox.on("uiRegister", () => {
        lightbox.pswp.ui.registerElement({
          name: "custom-caption",
          order: 9,
          isButton: false,
          appendTo: "root",
          html: "",
          onInit: (el, pswp) => {
            pswp.on("change", () => {
              const slideEl = pswp.currSlide?.data?.element;
              const caption =
                slideEl?.closest("figure")?.querySelector("figcaption")?.textContent?.trim() ||
                slideEl?.dataset?.pswpCaption?.trim() ||
                "";
              el.textContent = caption;
              el.hidden = !caption;
            });
          },
        });
      });

      lightbox.init();
    };

    if (collageLinks.length) {
      createLightbox("[data-collage]", "a.gallery-link");
    }
    if (galleryLinks.length) {
      createLightbox("[data-pswp-gallery]", "a.gallery-link:not(.prose-collage-item)");
    }
  });
}

// Copy button for code blocks
const copyTimers = new WeakMap();

const writeClipboardText = async (text) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  textarea.remove();
  if (!ok) {
    throw new Error("Copy command failed");
  }
};

document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-code-copy]");
  if (!button) return;

  const pre = button.closest(".code-block")?.querySelector("pre");
  const code = pre?.textContent ?? "";
  if (!code) return;

  try {
    await writeClipboardText(code);
    button.dataset.copied = "true";
    button.setAttribute("aria-label", "Copied");
    button.setAttribute("title", "Copied");

    const prevTimer = copyTimers.get(button);
    if (prevTimer) {
      clearTimeout(prevTimer);
    }

    const timer = window.setTimeout(() => {
      delete button.dataset.copied;
      button.setAttribute("aria-label", "Copy code");
      button.setAttribute("title", "Copy code");
      copyTimers.delete(button);
    }, 1800);
    copyTimers.set(button, timer);
  } catch {
    // Ignore clipboard rejection in restricted contexts
  }
});

// Reveal site only after stylesheets, fonts, layout, and images have finished loading
const waitForImage = (img) => {
  if (img.closest("[hidden]")) {
    return Promise.resolve();
  }
  if (img.loading === "lazy") {
    img.loading = "eager";
  }
  if (img.complete) {
    return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
  }
  return new Promise((resolve) => {
    const done = () => {
      if (img.decode) {
        img.decode().catch(() => {}).finally(resolve);
      } else {
        resolve();
      }
    };
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", resolve, { once: true });
  });
};

const finishReveal = (instant = false) => {
  const root = document.documentElement;
  if (window.__siteRevealFallback) {
    clearTimeout(window.__siteRevealFallback);
  }
  if (measureNav) {
    measureNav();
  }
  const applyReveal = () => {
    root.classList.remove("is-loading");
    const preloader = document.querySelector("[data-site-preloader]");
    if (preloader) {
      if (instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        preloader.hidden = true;
        return;
      }
      const hide = () => {
        preloader.hidden = true;
      };
      preloader.addEventListener("transitionend", hide, { once: true });
      window.setTimeout(hide, 250);
    }
  };

  if (instant) {
    applyReveal();
    return;
  }

  requestAnimationFrame(() => {
    requestAnimationFrame(applyReveal);
  });
};

const revealAfterFullLoad = async () => {
  if (!document.documentElement.classList.contains("is-loading")) return;

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const minLoaderBeat = prefersReduced
    ? Promise.resolve()
    : new Promise((resolve) => window.setTimeout(resolve, 320));

  const waitForWindowLoad =
    document.readyState === "complete"
      ? Promise.resolve()
      : new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));

  const waitForFonts = () => (document.fonts?.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve());
  const imagesReady = Promise.all(Array.from(document.querySelectorAll("img"), waitForImage));
  const timeout = new Promise((resolve) => window.setTimeout(resolve, 8000));

  await Promise.race([
    Promise.all([
      minLoaderBeat,
      waitForWindowLoad.then(() => Promise.all([waitForFonts(), imagesReady])),
    ]),
    timeout,
  ]);

  finishReveal();
};

revealAfterFullLoad();

window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    finishReveal(true);
  }
});

// GSAP ScrambleText on nav link hover
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const navLinks = document.querySelectorAll(".site-nav-link");

const scrambleNavLink = (link) => {
  if (reducedMotionQuery.matches) return;
  const originalText = link.dataset.scrambleText;
  if (!originalText) return;

  gsap.to(link, {
    duration: 0.42,
    ease: "none",
    overwrite: "auto",
    scrambleText: {
      text: originalText,
      chars: "upperAndLowerCase",
      speed: 0.5,
      revealDelay: 0.05,
      tweenLength: false,
    },
  });
};

navLinks.forEach((link) => {
  const originalText = link.textContent?.trim();
  if (!originalText) return;
  link.dataset.scrambleText = originalText;
  if (!link.hasAttribute("aria-label")) {
    link.setAttribute("aria-label", originalText);
  }

  link.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch") return;
    scrambleNavLink(link);
  });

  link.addEventListener("focus", () => {
    if (link.matches(":focus-visible")) {
      scrambleNavLink(link);
    }
  });
});
