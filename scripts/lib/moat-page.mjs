/**
 * Parse the MOAT member price list.
 *
 * `https://commandcode.ai/moat` renders one row per model with the member price
 * and the non-member price struck out. The page is server-rendered, so the
 * prices are in the markup; no JavaScript is executed. The row boundary is the
 * `data-moat-row` attribute, which is stable markup rather than presentation.
 *
 * The two prices of a column appear in document order only while the page shows
 * member prices first. The page has a "without membership" toggle, so the order
 * is not a contract: the member price is the bold one, the list price is the
 * struck-out one. This parser keys on the class, never on the position.
 *
 * @module @kara/dsh-token-usage/scripts/lib/moat-page
 */

/** Where the list is published. Used for the profile's `source` field. */
export const MOAT_URL = 'https://commandcode.ai/moat';

const ROW = /<a\b[^>]*data-moat-row="([^"]+)"([\s\S]*?)<\/a>/g;
const BOLD_PRICE = /<p class="font-bold">\$([0-9.]+)<\/p>/;
const LIST_PRICE = /<p class="text-\[12px\] text-\[var\(--mp-sep\)\] line-through">\$([0-9.]+)<\/p>/;
const BOLD_PRICES = /<p class="font-bold">\$([0-9.]+)<\/p>/g;
const LIST_PRICES = /line-through">\$([0-9.]+)<\/p>/g;
const SAVE = /save\s+(\d+)%/;
const LABEL = /<span class="font-medium underline[^"]*">([^<]+)<\/span>/;
const BAND = /data-moat-band="([^"]+)"/;

/**
 * Parse the page.
 *
 * @param {string} html
 * @returns {{ slug: string, label: string, savePercent: number, member: { input: number, output: number, cacheRead: number }, list: { input: number, output: number, cacheRead: number }, band: string|null }[]}
 */
export function parseMoatPage(html) {
  const rows = [];
  if (typeof html !== 'string' || html.length === 0) return rows;
  for (const match of html.matchAll(ROW)) {
    const [, slug, body] = match;
    const member = numbers(body, BOLD_PRICES);
    const list = numbers(body, LIST_PRICES);
    // Three columns per price block: input, output, cache read. A row with
    // fewer is not a price row, and guessing would put a wrong rate in a
    // profile that then prices every call of that model.
    if (member.length < 3 || list.length < 3) continue;
    const save = SAVE.exec(body);
    const label = LABEL.exec(body);
    const band = BAND.exec(body);
    rows.push({
      slug,
      label: label === null ? slug : decodeEntities(label[1]).trim(),
      savePercent: save === null ? discountOf(member[0], list[0]) : Number(save[1]),
      member: { input: member[0], output: member[1], cacheRead: member[2] },
      list: { input: list[0], output: list[1], cacheRead: list[2] },
      band: band === null ? null : band[1],
    });
  }
  return rows;
}

/**
 * The displayed discount, when the badge is missing.
 *
 * @param {number} member @param {number} list
 */
function discountOf(member, list) {
  if (!(list > 0) || !(member > 0)) return 0;
  return Math.round((1 - member / list) * 100);
}

/** @param {string} body @param {RegExp} pattern */
function numbers(body, pattern) {
  return [...body.matchAll(pattern)].map((match) => Number(match[1])).filter((value) => Number.isFinite(value));
}

/** @param {string} text */
function decodeEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, '');
}

export { BOLD_PRICE, LIST_PRICE };
