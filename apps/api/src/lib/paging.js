const wholeNumber = (value, fallback) => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? n : fallback;
};

export function readPage(query, { limit = 24, max = 100 } = {}) {
  const page = Math.min(wholeNumber(query.page, 1), 10000);
  const size = Math.min(wholeNumber(query.limit, limit), max);
  return { page, limit: size, skip: (page - 1) * size };
}

export function pageInfo({ page, limit }, total) {
  return { page, limit, total, hasMore: page * limit < total };
}
