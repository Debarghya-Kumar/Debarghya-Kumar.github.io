---
title: Markdown Elements Reference
description: A reference post showing every Markdown element rendered with the site prose styles.
date: 2026-11-29
draft: false
cover_image: https://images.unsplash.com/photo-1620919113496-a03e975cb2a7?auto=format&fit=crop&w=1000&q=80
cover_image_alt: Minimalist architectural lines from Unsplash
tags:
  - Markdown
  - Reference
---
This post renders all standard Markdown elements inside the site prose container. Body paragraphs use justified alignment with automatic hyphenation so multi-line blocks align cleanly along both margins without wide word gaps.

You can use **bold text**, *italic text*, ***bold italic text***, ~~strikethrough text~~, `inline code`, and [external links](https://www.11ty.dev/) directly inside a paragraph. Bare URLs such as https://debarghya.me also link automatically.

## Headings hierarchy

### Third-level heading

#### Fourth-level heading

Subheadings switch back to left alignment and skip hyphenation so technical titles and labels stay legible.

---

## Lists and nesting

Unordered lists support nested items:

- First top-level item with enough words to wrap cleanly across multiple lines under justified alignment.
- Second top-level item.
  - Nested child item one.
  - Nested child item two.
- Third top-level item.

Ordered lists preserve sequential numbering:

1. Write content in Markdown inside `src/content/blog/` or Pages CMS.
2. Add local images under `src/uploads/` or paste an external image URL.
   1. Eleventy Image generates responsive AVIF, WebP, and JPEG widths.
   2. Post and inline images stay capped at `400px` height.
3. Run `npm run build` to output static HTML.

## Blockquotes

> Simplicity is achieved when removing another element breaks the intent of the page. Keep structure plain and let spacing carry the hierarchy.

## Code blocks

```js
export function formatDate(input) {
  const date = input instanceof Date ? input : new Date(input);
  return date.toISOString().slice(0, 10);
}
```

## Tables

| Element | Markdown syntax | Rendering rule |
| --- | --- | --- |
| Bold | `**text**` | Font weight 600 |
| Code | `` `code` `` | Subtle mono badge |
| Rule | `---` | Hairline divider |
| Image | `![alt](src)` | Capped at 400px height |

## Inline images

Images inside Markdown prose keep their aspect ratio and stay capped at a maximum height of 400px:

![Minimalist study from Unsplash](https://images.unsplash.com/photo-1590523277543-a94d2e4eb00b?auto=format&fit=crop&w=1000&q=80)

## Grouped inline image collages

Placing multiple images back-to-back in Markdown automatically arranges them into a responsive collage (`2`, `3`, `4`, or `5+` tiles with an overflow counter) that opens together in PhotoSwipe on click:

![Study 01 from Unsplash](https://images.unsplash.com/photo-1620919113496-a03e975cb2a7?auto=format&fit=crop&w=1000&q=80)
![Study 02 from Unsplash](https://images.unsplash.com/photo-1604999565976-8913ad2ddb7c?auto=format&fit=crop&w=1000&q=80)
![Study 03 from Unsplash](https://images.unsplash.com/photo-1540206351-d6465b3ac5c1?auto=format&fit=crop&w=1000&q=80)

Six consecutive images render five tiles with a `+1` overlay on the fifth tile while keeping all six slides navigable in the lightbox:

![Collage frame 1](https://images.unsplash.com/photo-1620919113496-a03e975cb2a7?auto=format&fit=crop&w=1000&q=80)

![Collage frame 2](https://images.unsplash.com/photo-1604999565976-8913ad2ddb7c?auto=format&fit=crop&w=1000&q=80)

![Collage frame 3](https://images.unsplash.com/photo-1540206351-d6465b3ac5c1?auto=format&fit=crop&w=1000&q=80)

![Collage frame 4](https://images.unsplash.com/photo-1622890806166-111d7f6c7c97?auto=format&fit=crop&w=1000&q=80)

![Collage frame 5](https://images.unsplash.com/photo-1590523277543-a94d2e4eb00b?auto=format&fit=crop&w=1000&q=80)

![Collage frame 6](https://images.unsplash.com/photo-1575424909138-46b05e5919ec?auto=format&fit=crop&w=1000&q=80)
