import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  HtmlBasePlugin,
  IdAttributePlugin,
  InputPathToUrlTransformPlugin,
  RenderPlugin,
} from "@11ty/eleventy";
import eleventyNavigationPlugin from "@11ty/eleventy-navigation";
import rssPlugin from "@11ty/eleventy-plugin-rss";
import syntaxHighlight from "@11ty/eleventy-plugin-syntaxhighlight";
import EleventyVitePlugin from "@11ty/eleventy-plugin-vite";
import eleventyImg, { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import tailwindcss from "@tailwindcss/vite";
import feather from "feather-icons";

function toHttpsBase(url) {
  const cleaned = String(url || "https://debarghya.me")
    .trim()
    .replace(/^http:\/\//i, "https://");
  return `${cleaned.replace(/\/+$/, "")}/`;
}

function absoluteSiteUrl(urlPath = "/", baseUrl = "https://debarghya.me") {
  const base = toHttpsBase(baseUrl);
  if (!urlPath) return base;
  const str = String(urlPath).trim();
  if (/^https?:\/\//i.test(str)) {
    return str.replace(/^http:\/\//i, "https://");
  }
  return new URL(str.replace(/^\/+/, ""), base).toString();
}

const gitLastModCache = new Map();

function getGitLastModified(inputPath) {
  if (!inputPath) return null;
  if (gitLastModCache.has(inputPath)) {
    return gitLastModCache.get(inputPath);
  }
  let result = null;
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cI", "--", inputPath], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (out) {
      const parsed = new Date(out);
      if (!Number.isNaN(parsed.getTime())) {
        result = parsed;
      }
    }
  } catch {
    // Ignore when git metadata is unavailable
  }
  gitLastModCache.set(inputPath, result);
  return result;
}

function toValidDate(val) {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function resolveLastModified(item) {
  const explicit = toValidDate(item?.data?.updated || item?.data?.dateModified);
  if (explicit) return explicit;

  const gitDate = getGitLastModified(item?.inputPath);
  const itemDate = toValidDate(item?.date);
  if (gitDate && itemDate) {
    return gitDate.getTime() >= itemDate.getTime() ? gitDate : itemDate;
  }
  return gitDate || itemDate;
}

function getVerifiedSocialUrls(site = {}) {
  const urls = [];
  const addIfProfileUrl = (candidate) => {
    if (!candidate || typeof candidate !== "string") return;
    const trimmed = candidate.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    try {
      const parsed = new URL(trimmed.replace(/^http:\/\//i, "https://"));
      if (parsed.pathname && parsed.pathname !== "/") {
        const clean = parsed.toString();
        if (!urls.includes(clean)) urls.push(clean);
      }
    } catch {
      // Ignore malformed URLs
    }
  };

  if (site.social?.github) addIfProfileUrl(site.social.github);
  if (Array.isArray(site.socials)) {
    for (const entry of site.socials) {
      addIfProfileUrl(entry?.url);
    }
  }
  return urls;
}

function buildJsonLdPayload({
  site = {},
  page = {},
  title = "",
  description = "",
  canonicalUrl = "",
  ogImage = "",
  schemaType = "",
  datePublished = null,
  dateModified = null,
  updated = null,
  tags = [],
  languages = [],
  avatarUrl = "",
  liveUrl = "",
  repoUrl = "",
  noindex = false,
}) {
  if (noindex || !canonicalUrl || page.url === "/404.html") {
    return "";
  }

  const base = toHttpsBase(site.url);
  const personId = `${base}#person`;
  const websiteId = `${base}#website`;
  const authorName = site.author || site.name || site.title;
  const verifiedSocials = getVerifiedSocialUrls(site);
  const resolvedModDate = resolveLastModified({
    inputPath: page.inputPath,
    date: datePublished || page.date,
    data: { updated: updated || dateModified },
  });

  const personNode = {
    "@type": "Person",
    "@id": personId,
    name: authorName,
    url: base,
    ...(site.jobTitle ? { jobTitle: site.jobTitle } : {}),
    ...(site.description ? { description: site.description } : {}),
    ...(avatarUrl ? { image: avatarUrl } : {}),
    ...(verifiedSocials.length ? { sameAs: verifiedSocials } : {}),
    ...(page.url === "/" && Array.isArray(languages) && languages.length ? { knowsAbout: languages } : {}),
  };

  const websiteNode = {
    "@type": "WebSite",
    "@id": websiteId,
    url: base,
    name: site.name || site.title,
    description: site.description,
    inLanguage: site.language || "en",
    publisher: { "@id": personId },
  };

  const graph = [websiteNode, personNode];

  if (page.url === "/about/") {
    graph.push({
      "@type": "ProfilePage",
      "@id": `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: title || "About",
      description,
      inLanguage: site.language || "en",
      isPartOf: { "@id": websiteId },
      mainEntity: { "@id": personId },
    });
  } else if (schemaType === "BlogPosting") {
    const pubIso = toValidDate(datePublished)?.toISOString();
    const modIso = resolvedModDate?.toISOString() || pubIso;
    graph.push({
      "@type": "BlogPosting",
      "@id": `${canonicalUrl}#article`,
      headline: title,
      description,
      ...(ogImage ? { image: ogImage } : {}),
      author: { "@id": personId },
      publisher: { "@id": personId },
      ...(pubIso ? { datePublished: pubIso } : {}),
      ...(modIso ? { dateModified: modIso } : {}),
      mainEntityOfPage: {
        "@type": "WebPage",
        "@id": canonicalUrl,
      },
      isPartOf: { "@id": websiteId },
      inLanguage: site.language || "en",
      ...(Array.isArray(tags) && tags.length ? { keywords: tags.join(", ") } : {}),
    });
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: base },
        { "@type": "ListItem", position: 2, name: "Blog", item: absoluteSiteUrl("/blog/", base) },
        { "@type": "ListItem", position: 3, name: title, item: canonicalUrl },
      ],
    });
  } else if (schemaType === "CreativeWork") {
    const pubIso = toValidDate(datePublished)?.toISOString();
    const modIso = resolvedModDate?.toISOString() || pubIso;
    const sameAs = [liveUrl, repoUrl]
      .filter((u) => typeof u === "string" && /^https?:\/\//i.test(u) && u.replace(/\/+$/, "") !== base.replace(/\/+$/, ""));
    graph.push({
      "@type": "CreativeWork",
      "@id": `${canonicalUrl}#work`,
      name: title,
      description,
      url: canonicalUrl,
      ...(ogImage ? { image: ogImage } : {}),
      author: { "@id": personId },
      ...(pubIso ? { datePublished: pubIso } : {}),
      ...(modIso ? { dateModified: modIso } : {}),
      inLanguage: site.language || "en",
      isPartOf: { "@id": websiteId },
      ...(Array.isArray(tags) && tags.length ? { keywords: tags.join(", ") } : {}),
      ...(sameAs.length ? { sameAs } : {}),
    });
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: base },
        { "@type": "ListItem", position: 2, name: "Projects", item: absoluteSiteUrl("/projects/", base) },
        { "@type": "ListItem", position: 3, name: title, item: canonicalUrl },
      ],
    });
  } else if (page.url && page.url !== "/") {
    const isCollection = page.url === "/blog/" || page.url === "/projects/" || page.url === "/gallery/";
    graph.push({
      "@type": isCollection ? "CollectionPage" : "WebPage",
      "@id": `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: title || site.name || site.title,
      description,
      inLanguage: site.language || "en",
      isPartOf: { "@id": websiteId },
    });
  }

  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

function renderFeatherSvg(name, className = "size-3.5", filled = false) {
  const icon = feather.icons[name];
  if (!icon) {
    throw new Error(`Unknown Feather icon: "${name}"`);
  }
  return icon.toSvg({
    class: ["shrink-0", filled ? "feather-filled" : "", className].filter(Boolean).join(" "),
    "stroke-width": 1.75,
    "aria-hidden": "true",
  });
}

function hasClass(node, className) {
  const cls = typeof node?.attrs?.class === "string" ? node.attrs.class : "";
  return cls.split(/\s+/).includes(className);
}

function findDescendantImg(node) {
  if (!node || typeof node !== "object") return null;
  if (node.tag === "img") return node;
  if (!Array.isArray(node.content)) return null;
  for (const child of node.content) {
    const found = findDescendantImg(child);
    if (found) return found;
  }
  return null;
}

function getLightboxImageHref(imgNode) {
  const srcset = imgNode?.attrs?.srcset;
  if (typeof srcset === "string" && srcset.trim()) {
    const candidates = srcset
      .split(",")
      .map((part) => part.trim().split(/\s+/)[0])
      .filter(Boolean);
    if (candidates.length) {
      return candidates[candidates.length - 1];
    }
  }
  return typeof imgNode?.attrs?.src === "string" ? imgNode.attrs.src : "";
}

function createImageLightboxLink(node, className, extraAttrs = {}, extraChildren = []) {
  const imgNode = node.tag === "img" ? node : findDescendantImg(node);
  const href = getLightboxImageHref(imgNode);
  if (!href || imgNode?.attrs?.["aria-hidden"] === "true") {
    return null;
  }

  const alt = typeof imgNode.attrs?.alt === "string" ? imgNode.attrs.alt.trim() : "";
  return {
    tag: "a",
    attrs: {
      href,
      class: className,
      "data-cropped": "true",
      ...(alt
        ? { "data-pswp-caption": alt, "aria-label": `Open ${alt} in lightbox` }
        : { "aria-label": "Open image in lightbox" }),
      ...extraAttrs,
    },
    content: [node, ...extraChildren],
  };
}

function extractImageOnlyParagraphItems(node) {
  if (!node || typeof node !== "object" || node.tag !== "p" || node.attrs?.["aria-hidden"] === "true") {
    return null;
  }
  if (!Array.isArray(node.content) || !node.content.length) {
    return null;
  }

  const items = [];
  for (const child of node.content) {
    if (typeof child === "string") {
      if (child.trim() !== "") return null;
      continue;
    }
    if (!child || typeof child !== "object") return null;
    if (child.tag === "br") continue;
    if (child.tag === "picture" || child.tag === "img") {
      const imgNode = child.tag === "img" ? child : findDescendantImg(child);
      if (!getLightboxImageHref(imgNode) || imgNode?.attrs?.["aria-hidden"] === "true") {
        return null;
      }
      items.push(child);
      continue;
    }
    return null;
  }

  return items.length ? items : null;
}

function createFacebookCollageNode(items) {
  const total = items.length;
  const visibleCount = Math.min(total, 5);
  const overflow = total - 5;

  const tiles = items
    .map((itemNode, idx) => {
      const isOverflowTile = overflow > 0 && idx === 4;
      const isHiddenExtra = idx >= 5;
      const extraAttrs = {
        ...(isOverflowTile ? { "data-collage-overflow": "true" } : {}),
        ...(isHiddenExtra ? { hidden: "" } : {}),
      };
      const extraChildren = isOverflowTile
        ? [{ tag: "span", attrs: { class: "prose-collage-more", "aria-hidden": "true" }, content: [`+${overflow}`] }]
        : [];
      const className = isHiddenExtra
        ? "prose-collage-item gallery-link prose-collage-extra"
        : "prose-collage-item gallery-link";

      return createImageLightboxLink(itemNode, className, extraAttrs, extraChildren);
    })
    .filter(Boolean);

  return {
    tag: "div",
    attrs: {
      class: "prose-collage",
      "data-collage": "",
      "data-collage-count": String(visibleCount),
      "data-count": String(total),
    },
    content: tiles,
  };
}

function groupConsecutiveProseImages(children, state) {
  if (!Array.isArray(children)) return children;

  const out = [];
  let imageRun = [];
  let firstParagraphAttrs = null;
  let pendingWhitespace = [];

  const flushRun = () => {
    if (!imageRun.length) return;
    if (imageRun.length === 1) {
      const link = createImageLightboxLink(imageRun[0], "prose-image-link gallery-link");
      out.push({
        tag: "p",
        ...(firstParagraphAttrs ? { attrs: firstParagraphAttrs } : {}),
        content: [link || imageRun[0]],
      });
    } else {
      out.push(createFacebookCollageNode(imageRun));
    }
    imageRun = [];
    firstParagraphAttrs = null;
  };

  for (const child of children) {
    if (typeof child === "string" && child.trim() === "") {
      if (imageRun.length) {
        pendingWhitespace.push(child);
      } else {
        out.push(child);
      }
      continue;
    }

    const extracted = extractImageOnlyParagraphItems(child);
    if (extracted) {
      if (!imageRun.length) {
        firstParagraphAttrs = child.attrs || null;
      }
      pendingWhitespace = [];
      imageRun.push(...extracted);
      continue;
    }

    flushRun();
    if (pendingWhitespace.length) {
      out.push(...pendingWhitespace);
      pendingWhitespace = [];
    }
    out.push(...wrapProseImagesInTree([child], state));
  }

  flushRun();
  if (pendingWhitespace.length) {
    out.push(...pendingWhitespace);
  }
  return out;
}

function wrapProseImagesInTree(nodes, state = { inProse: false, inLink: false, hidden: false }) {
  if (!Array.isArray(nodes)) return nodes;

  return nodes.map((node) => {
    if (!node || typeof node !== "object") return node;

    const isProseRoot = !state.inProse && hasClass(node, "prose-content");
    const nextState = {
      inProse: state.inProse || isProseRoot,
      inLink: state.inLink || node.tag === "a",
      hidden: state.hidden || node.attrs?.["aria-hidden"] === "true",
    };

    if (isProseRoot && !state.inLink && !nextState.hidden && Array.isArray(node.content)) {
      node.content = groupConsecutiveProseImages(node.content, nextState);
      return node;
    }

    const isImageContainer = node.tag === "picture" || node.tag === "img";
    if (nextState.inProse && !state.inLink && !nextState.hidden && isImageContainer) {
      const link = createImageLightboxLink(node, "prose-image-link gallery-link");
      if (link) return link;
    }

    if (Array.isArray(node.content)) {
      node.content = wrapProseImagesInTree(node.content, nextState);
    }
    return node;
  });
}

function wrapCodeBlocks(html) {
  const copyIcon = renderFeatherSvg("copy", "size-3.5");
  const checkIcon = renderFeatherSvg("check", "size-3.5");

  return html.replace(/<pre(\b[^>]*)>([\s\S]*?)<\/pre>/g, (match, attrs, body) => {
    if (attrs.includes("data-no-copy")) {
      return match;
    }

    return [
      `<div class="code-block">`,
      `<button type="button" class="code-copy-btn" data-code-copy aria-label="Copy code" title="Copy code">`,
      `<span class="code-copy-icon">${copyIcon}</span>`,
      `<span class="code-copied-icon" aria-hidden="true">${checkIcon}</span>`,
      `</button>`,
      `<pre${attrs}>${body}</pre>`,
      `</div>`,
    ].join("");
  });
}

export default function (eleventyConfig) {
  // Core Eleventy v3 plugins
  eleventyConfig.addPlugin(HtmlBasePlugin);
  eleventyConfig.addPlugin(IdAttributePlugin);
  eleventyConfig.addPlugin(InputPathToUrlTransformPlugin);
  eleventyConfig.addPlugin(RenderPlugin);
  eleventyConfig.addPlugin(eleventyNavigationPlugin);
  eleventyConfig.addPlugin(rssPlugin);

  // Build-time PrismJS syntax highlighting for Markdown code blocks & {% highlight %}
  eleventyConfig.addPlugin(syntaxHighlight, {
    preAttributes: {
      tabindex: "0",
      "data-language": ({ language }) => language || "",
    },
  });

  // Preserve Eleventy's non-HTML outputs (feed.xml, sitemap.xml, robots.txt, site.webmanifest) through Vite build
  const nonHtmlOutputs = new Map();
  eleventyConfig.on("eleventy.before", () => {
    nonHtmlOutputs.clear();
  });

  // Vite + Tailwind CSS v4 integration
  eleventyConfig.addPlugin(EleventyVitePlugin, {
    viteOptions: {
      plugins: [
        tailwindcss(),
        {
          name: "eleventy-preserve-non-html",
          generateBundle() {
            for (const [fileName, source] of nonHtmlOutputs) {
              this.emitFile({ type: "asset", fileName, source });
            }
          },
        },
      ],
      resolve: {
        alias: {
          "/node_modules": path.resolve(".", "node_modules"),
        },
      },
    },
  });

  // Build-time image optimization for all <img> tags (including Markdown images)
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    extensions: "html",
    formats: ["avif", "webp", "auto"],
    widths: [400, 800, 1200],
    urlPath: "/img/",
    outputDir: path.join("_site", "public", "img"),
    htmlOptions: {
      imgAttributes: {
        loading: "lazy",
        decoding: "async",
        sizes: "(max-width: 900px) 100vw, 848px",
      },
    },
  });

  // Wrap inline .prose-content images with PhotoSwipe lightbox links after eleventy-img runs
  eleventyConfig.htmlTransformer.addPosthtmlPlugin(
    "html",
    () => (tree) => {
      const isDocument = Array.isArray(tree) && tree.some((node) => node?.tag === "html");
      if (!isDocument) return tree;
      return wrapProseImagesInTree(tree);
    },
    { priority: -10, name: "body-image-lightbox" }
  );

  // Wrap rendered <pre> code blocks with a Feather copy button in full HTML documents only
  eleventyConfig.addTransform("wrapCodeBlocks", function (content) {
    if (this.page?.outputPath?.endsWith(".html")) {
      if (!/^\s*<!doctype\s+html/i.test(content) || !content.includes("<pre")) {
        return content;
      }
      return wrapCodeBlocks(content);
    }

    if (this.page?.outputPath) {
      const outputDir = eleventyConfig.directories?.output || "_site";
      const relPath = path.relative(outputDir, this.page.outputPath).split(path.sep).join("/");
      if (relPath && !relPath.startsWith("..") && !relPath.startsWith("public/")) {
        nonHtmlOutputs.set(relPath, content);
      }
    }
    return content;
  });

  // Enable URL auto-linking in Markdown
  eleventyConfig.amendLibrary("md", (mdLib) => {
    mdLib.set({ linkify: true, typographer: false });
  });

  // Passthrough copy for Vite-processed assets, static icons, OG image, and GitHub Pages CNAME
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy({ CNAME: "public/CNAME" });
  eleventyConfig.addPassthroughCopy({ "src/assets/icons/favicon.ico": "public/favicon.ico" });
  eleventyConfig.addPassthroughCopy({ "src/assets/icons": "public/assets/icons" });
  eleventyConfig.addPassthroughCopy({ "src/assets/images/og-image.png": "public/assets/images/og-image.png" });

  // SEO URL, sitemap, Open Graph image, and JSON-LD filters
  eleventyConfig.addFilter("absoluteSiteUrl", (urlPath, baseUrl) =>
    absoluteSiteUrl(urlPath, baseUrl)
  );

  eleventyConfig.addFilter("lastModifiedDate", (item) => {
    const resolved = resolveLastModified(item);
    return resolved ? resolved.toISOString() : "";
  });

  eleventyConfig.addNunjucksAsyncFilter("resolveSeoImage", async (imagePath, baseUrl, fallbackPath, callback) => {
    const raw = imagePath || fallbackPath || "/assets/images/og-image.png";
    if (/^https?:\/\//i.test(raw) || raw.startsWith("/assets/")) {
      callback(null, absoluteSiteUrl(raw, baseUrl));
      return;
    }

    const inputDir = eleventyConfig.directories?.input || "src";
    const localFile = path.resolve(inputDir, raw.replace(/^\/+/, ""));
    if (fs.existsSync(localFile)) {
      try {
        const stats = await eleventyImg(localFile, {
          widths: [1200],
          formats: ["jpeg"],
          urlPath: "/img/",
          outputDir: path.join("_site", "public", "img"),
        });
        const entry = stats?.jpeg?.[0];
        if (entry?.url) {
          callback(null, absoluteSiteUrl(entry.url, baseUrl));
          return;
        }
      } catch {
        // Fallback cleanly to default social image
      }
    }

    callback(null, absoluteSiteUrl(fallbackPath || "/assets/images/og-image.png", baseUrl));
  });

  eleventyConfig.addFilter("sitemapEntries", (allItems = [], site = {}) => {
    const seen = new Set();
    const entries = [];
    const base = toHttpsBase(site.url);

    for (const item of allItems) {
      const data = item?.data || {};
      if (!item?.url || !item?.outputPath || !item.outputPath.endsWith(".html")) continue;
      if (item.url === "/404.html") continue;
      if (data.draft || data.noindex || data.eleventyExcludeFromSitemap) continue;
      if (data.seo?.index === false || data.permalink === false) continue;
      if (data.redirect || data.redirect_to) continue;
      if (data.pagination && data.pagination.pageNumber > 0 && data.seo?.index !== true) continue;

      const loc = absoluteSiteUrl(item.url, base);
      if (typeof data.seo?.canonical === "string" && data.seo.canonical.trim()) {
        const explicitCanonical = absoluteSiteUrl(data.seo.canonical, base);
        if (explicitCanonical !== loc) continue;
      }
      if (seen.has(loc)) continue;
      seen.add(loc);

      const mod = resolveLastModified(item);
      entries.push({
        loc,
        lastmod: mod ? mod.toISOString().slice(0, 10) : "",
      });
    }

    return entries.sort((a, b) => {
      if (a.loc === base) return -1;
      if (b.loc === base) return 1;
      return a.loc.localeCompare(b.loc);
    });
  });

  eleventyConfig.addFilter("buildJsonLd", (payload) => buildJsonLdPayload(payload));

  // Date formatting filters for Nunjucks templates
  eleventyConfig.addFilter("readableDate", (dateObj) => {
    if (!dateObj) return "";
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(d);
  });

  eleventyConfig.addFilter("htmlDateString", (dateObj) => {
    if (!dateObj) return "";
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    return d.toISOString().slice(0, 10);
  });

  eleventyConfig.addFilter("isoDateString", (dateObj) => {
    const d = toValidDate(dateObj);
    return d ? d.toISOString() : "";
  });

  // Feather icon shortcode for build-time inline SVG rendering
  eleventyConfig.addShortcode("feather", (name, className = "size-3.5", filled = false) =>
    renderFeatherSvg(name, className, filled)
  );

  // Collections sorted newest first, excluding drafts in production
  eleventyConfig.addCollection("posts", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("src/content/blog/*.md")
      .filter((item) => !item.data.draft)
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addCollection("projects", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("src/content/projects/*.md")
      .sort((a, b) => (b.date || 0) - (a.date || 0));
  });

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      layouts: "_layouts",
      data: "_data",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
    templateFormats: ["md", "njk", "html"],
  };
}
