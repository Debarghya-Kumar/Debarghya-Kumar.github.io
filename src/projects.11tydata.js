export default {
  layout: "projects.njk",
  pagination: {
    data: "collections.projects",
    size: 10,
    alias: "projects",
    generatePageOnEmptyData: true,
  },
  permalink: "/projects/{% if pagination.pageNumber > 0 %}page-{{ pagination.pageNumber + 1 }}/{% endif %}",
};
