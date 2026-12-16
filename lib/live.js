/**
 * Live configuration resolution.
 *
 * Fields marked `.volatile()` are parsed by schemastery into references read
 * with `.get()`, and the settings service projects only those fields into its
 * form. Every consumer here wants plain values, and a saved volatile value must
 * apply without remounting the plugin. Reading the namespace from the settings
 * service on demand, merging it over the apply-time config, and unwrapping the
 * volatile references gives both.
 *
 * @module @kara/dsh-token-usage/live
 */

const TTL_MS = 500;
const cache = new Map();

/** @param {unknown} value */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @param {unknown} base
 * @param {unknown} live
 * @returns {unknown}
 */
function merge(base, live) {
  if (!isPlainObject(base) || !isPlainObject(live)) return live;
  const result = { ...base };
  for (const [key, value] of Object.entries(live)) {
    if (value === undefined) continue;
    result[key] = merge(base[key], value);
  }
  return result;
}

/**
 * Resolve volatile references and return plain data.
 *
 * @param {unknown} value
 * @returns {unknown}
 */
export function plain(value) {
  if (value === null || typeof value !== 'object') return value;
  if (typeof value.get === 'function') return plain(value.get());
  if (Array.isArray(value)) return value.map(plain);
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, plain(child)]));
}

/**
 * Effective configuration for this plugin.
 *
 * @param {object} ctx - plugin context; `settings` is optional.
 * @param {string} ns - profile entry id.
 * @param {object} fallback - plain configuration handed to `apply`.
 * @returns {object}
 */
export function liveConfig(ctx, ns, fallback) {
  const now = Date.now();
  const hit = cache.get(ns);
  if (hit !== undefined && now - hit.at < TTL_MS) return hit.value;
  let value = fallback;
  try {
    const settings = typeof ctx.get === 'function' ? ctx.get('settings') : undefined;
    const described = typeof settings?.describe === 'function' ? settings.describe({ redactSecrets: true }) : undefined;
    const entry = Array.isArray(described) ? described.find((item) => item?.ns === ns) : undefined;
    if (entry?.value !== null && typeof entry?.value === 'object') value = merge(fallback, entry.value);
  } catch {
    /* settings unavailable: keep the apply-time configuration */
  }
  const resolved = plain(value);
  cache.set(ns, { at: now, value: resolved });
  return resolved;
}

/** Clear the cache (tests and after a settings write). */
export function resetLiveConfig() {
  cache.clear();
}
