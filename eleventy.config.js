import path from "node:path";
import EleventyVitePlugin from "@11ty/eleventy-plugin-vite";
import { eleventyImageTransformPlugin } from "@11ty/eleventy-img";
import tailwindcss from "@tailwindcss/vite";
import feather from "feather-icons";

export default function (eleventyConfig) {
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
  eleventyConfig.addShortcode("feather", (name, className = "size-3.5", filled = false) => {
    const icon = feather.icons[name];
    if (!icon) {
      throw new Error(`Unknown Feather icon: "${name}"`);
    }
    return icon.toSvg({
      class: ["shrink-0", filled ? "feather-filled" : "", className].filter(Boolean).join(" "),
      "stroke-width": 1.75,
      "aria-hidden": "true",
    });
  });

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
