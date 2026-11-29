export default {
  layout: "blog.njk",
  pagination: {
    data: "collections.posts",
    size: 10,
    alias: "posts",
    generatePageOnEmptyData: true,
  },
  permalink: "/blog/{% if pagination.pageNumber > 0 %}page-{{ pagination.pageNumber + 1 }}/{% endif %}",
};
