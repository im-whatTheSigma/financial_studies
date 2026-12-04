const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix an internal path with the deploy base (matters for project sites like /financial_studies/). */
export const href = (path: string) => base + path;
