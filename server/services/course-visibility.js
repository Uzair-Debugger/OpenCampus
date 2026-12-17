function buildPublishedCourseFilter({ category, level, primaryLanguage, search } = {}) {
  const filters = {
    $and: [
      {
        $or: [
          { status: "published" },
          { status: { $in: ["draft", null] }, isPublised: true },
        ],
      },
    ],
  };

  if (String(search || "").trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filters.$and.push({
      $or: [
        { title: { $regex: escaped, $options: "i" } },
        { subtitle: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
      ],
    });
  }

  const addListFilter = (field, value) => {
    const values = Array.isArray(value) ? value : String(value || "").split(",");
    const nonEmptyValues = values.map((item) => String(item).trim()).filter(Boolean);
    if (nonEmptyValues.length) filters[field] = { $in: nonEmptyValues };
  };
  addListFilter("category", category);
  addListFilter("level", level);
  addListFilter("primaryLanguage", primaryLanguage);

  return filters;
}

function isPublicCourse(course) {
  if (!course || course.status === "archived") return false;
  return course.status === "published" || course.isPublised === true;
}

function getPublicationFields(data, existingPublishedAt) {
  if (data.status === "archived") {
    return { status: "archived", isPublised: false, publishedAt: existingPublishedAt || null };
  }
  if (data.status === "draft") {
    return { status: "draft", isPublised: false, publishedAt: null };
  }
  if (data.status === "published") {
    return { status: "published", isPublised: true, publishedAt: existingPublishedAt || new Date() };
  }
  if (data.isPublised === true || data.status === "published") {
    return { status: "published", isPublised: true, publishedAt: existingPublishedAt || new Date() };
  }
  if (data.isPublised === false || data.status === "draft") {
    return { status: "draft", isPublised: false, publishedAt: null };
  }
  return {};
}

module.exports = { buildPublishedCourseFilter, isPublicCourse, getPublicationFields };
