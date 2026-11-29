import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import {
  HtmlBasePlugin,
  IdAttributePlugin,
  InputPathToUrlTransformPlugin,
  RenderPlugin,
} from "@11ty/eleventy";
import eleventyNavigationPlugin from "@11ty/eleventy-navigation";
import { feedPlugin } from "@11ty/eleventy-plugin-rss";
import syntaxHighlight from "@11ty/eleventy-plugin-syntaxhighlight";
import EleventyVitePlugin from "@11ty/eleventy-plugin-vite";
import { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import tailwindcss from "@tailwindcss/vite";
import feather from "feather-icons";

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
  const siteData = JSON.parse(fs.readFileSync(path.resolve("src/_data/site.json"), "utf8"));
  const siteBaseUrl = `${(siteData.url || "https://debarghya.me").replace(/\/+$/, "")}/`;

  // Core Eleventy v3 plugins
  eleventyConfig.addPlugin(HtmlBasePlugin);
  eleventyConfig.addPlugin(IdAttributePlugin);
  eleventyConfig.addPlugin(InputPathToUrlTransformPlugin);
  eleventyConfig.addPlugin(RenderPlugin);
  eleventyConfig.addPlugin(eleventyNavigationPlugin);

  // Build-time PrismJS syntax highlighting for Markdown code blocks & {% highlight %}
  eleventyConfig.addPlugin(syntaxHighlight, {
    preAttributes: {
      tabindex: "0",
      "data-language": ({ language }) => language || "",
    },
  });

  // Atom feed generation for blog posts
  eleventyConfig.addPlugin(feedPlugin, {
    type: "atom",
    outputPath: "/feed.xml",
    collection: {
      name: "posts",
      limit: 20,
      sort: "descending",
    },
    metadata: {
      language: "en",
      title: siteData.title || "Debarghya Kumar",
      subtitle: siteData.description || "",
      base: siteBaseUrl,
      author: {
        name: siteData.author || "Debarghya Kumar",
      },
    },
  });

  // Stage non-HTML outputs (feed.xml, sitemap.xml, robots.txt) into Vite's publicDir before Vite runs
  eleventyConfig.on("eleventy.after", async ({ dir, runMode, outputMode, results }) => {
    if (runMode === "serve" || outputMode !== "fs" || !results?.length) {
      return;
    }

    const publicDir = path.join(dir.output, "public");
    for (const entry of results) {
      if (!entry.outputPath || entry.outputPath.endsWith(".html")) continue;
      const relPath = path.relative(dir.output, entry.outputPath);
      if (!relPath || relPath.startsWith("..") || relPath.startsWith(`public${path.sep}`)) {
        continue;
      }

      const targetPath = path.join(publicDir, relPath);
      await fsp.mkdir(path.dirname(targetPath), { recursive: true });
      await fsp.copyFile(entry.outputPath, targetPath);
    }
  });

  // Vite + Tailwind CSS v4 integration
  eleventyConfig.addPlugin(EleventyVitePlugin, {
    viteOptions: {
      plugins: [tailwindcss()],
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
    htmlOptions: {
      imgAttributes: {
        loading: "lazy",
        decoding: "async",
        sizes: "(max-width: 900px) 100vw, 848px",
      },
    },
  });

  // Wrap rendered <pre> code blocks with a Feather copy button in HTML pages only
  eleventyConfig.addTransform("wrapCodeBlocks", function (content) {
    if (!this.page?.outputPath?.endsWith(".html") || !content.includes("<pre")) {
      return content;
    }
    return wrapCodeBlocks(content);
  });

  // Enable URL auto-linking in Markdown
  eleventyConfig.amendLibrary("md", (mdLib) => {
    mdLib.set({ linkify: true, typographer: false });
  });

  // Passthrough copy for Vite-processed assets and GitHub Pages CNAME
  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy({ CNAME: "public/CNAME" });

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
