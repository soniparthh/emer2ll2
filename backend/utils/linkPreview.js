// Best-effort server-side Open Graph / link-preview fetcher (no external deps).
const MAX_HTML = 600 * 1024;

function decodeEntities(s) {
  if (!s) return s;
  return s
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#0?39;|&#x27;|&apos;/gi, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)));
}

function firstUrl(text) {
  const m = String(text || '').match(/https?:\/\/[^\s<>"')]+/i);
  return m ? m[0].replace(/[.,);]+$/, '') : null;
}

async function fetchLinkPreview(url) {
  try {
    if (!url || !/^https?:\/\//i.test(url)) return null;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 6000);
    let res;
    try {
      res = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LegalLensBot/1.0; +https://legallens.dev)', 'Accept': 'text/html' } });
    } finally { clearTimeout(t); }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('text/html')) return null;
    const html = (await res.text()).slice(0, MAX_HTML);

    const pick = (re) => { const m = html.match(re); return m ? decodeEntities(m[1].trim()) : null; };
    const meta = (prop) => pick(new RegExp('<meta[^>]+(?:property|name)=["\']' + prop + '["\'][^>]*content=["\']([^"\']+)["\']', 'i'))
      || pick(new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name)=["\']' + prop + '["\']', 'i'));

    const title = meta('og:title') || meta('twitter:title') || pick(/<title[^>]*>([^<]{1,300})<\/title>/i);
    const description = meta('og:description') || meta('twitter:description') || meta('description');
    let image = meta('og:image') || meta('og:image:url') || meta('twitter:image') || meta('twitter:image:src');

    const base = new URL(res.url || url);
    if (image && !/^https?:\/\//i.test(image)) { try { image = new URL(image, base.origin).href; } catch (e) { image = null; } }
    if (!title && !description && !image) return null;

    return {
      url,
      title: title ? title.slice(0, 200) : null,
      description: description ? description.slice(0, 300) : null,
      image: image || null,
      site: base.hostname.replace(/^www\./, ''),
    };
  } catch (e) { return null; }
}

module.exports = { fetchLinkPreview, firstUrl };
