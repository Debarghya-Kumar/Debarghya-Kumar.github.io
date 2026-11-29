---
title: Hello World
description: Launching the new Eleventy + Pages CMS site with optimized image uploads.
date: 2026-11-29
draft: false
cover_image: https://images.unsplash.com/photo-1540206351-d6465b3ac5c1?auto=format&fit=crop&w=1000&q=80
cover_image_alt: Minimalist visual backdrop from Unsplash
tags:
  - Eleventy
  - Pages CMS
---
Welcome to the blog. Images uploaded through Pages CMS into `src/uploads` (or remote Unsplash URLs) are automatically converted into responsive `<picture>` elements with AVIF and WebP formats during the Eleventy build.

## Why static files and Markdown

Keeping posts as plain Markdown files in Git means every edit is versioned, portable, and fast to serve. Pages CMS gives a web editor on top of the repository without adding a runtime database.

![Minimalist study from Unsplash](https://images.unsplash.com/photo-1622890806166-111d7f6c7c97?auto=format&fit=crop&w=1000&q=80)

## Typography and image pipeline

Every uploaded image runs through `@11ty/eleventy-img` during the build to emit AVIF, WebP, and JPEG widths. CSS stays compiled through Vite with Tailwind CSS and self-hosted Geist Mono font files.
