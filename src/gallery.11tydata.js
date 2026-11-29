export default {
  layout: "gallery.njk",
  pagination: {
    data: "items",
    size: 9,
    alias: "galleryItems",
    generatePageOnEmptyData: true,
  },
  permalink: "/gallery/{% if pagination.pageNumber > 0 %}page-{{ pagination.pageNumber + 1 }}/{% endif %}",
};
