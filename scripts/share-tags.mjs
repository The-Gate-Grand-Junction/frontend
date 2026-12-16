// Runs after `vite build` (from build-seo.mjs): writes each public route's own
// HTML with its title, description, canonical and share-image tags.
//
// Why: Facebook, iMessage, Slack and email apps read link previews from the
// raw HTML and never run JavaScript, so the tags useSeo sets in the browser
// never reach them. Netlify serves dist/about.html for /about ahead of the
// SPA fallback, and the app removes these static tags on start-up (main.ts)
// so useSeo's live ones don't double up.
//
// Copy, in order: the page's Studio Search & Social fields, then
// src/seo-pages.json (the same fallbacks useSeo uses). Image: the page's
// Share image, then Site Settings → Default share image, then /og-image.png.
// Studio edits reach these tags on the next deploy.
//
// Also starts the page's loading early: the three Sanity requests the app
// makes on arrival (page, Site Settings, menus) and, when the page opens with
// a hero photo, that photo. Without these the browser only learns of them
// once the app's JavaScript has loaded and run. The URLs must match the app's
// exactly (src/sanity-queries.json, useSanity's buildUrl, HeroSection's
// srcset), or the browser fetches twice.
import fs from 'node:fs'
import { createImageUrlBuilder } from '@sanity/image-url'

const TITLE_MAX = 60
const DESCRIPTION_MAX = 158
const DEFAULT_IMAGE_ALT = 'The Gate: A Meeting Venue. Prayer, worship, Bible study and conferences in Grand Junction, CO'

// Same trimming as useSeo.ts, so the static and live tags agree
function trimAtWord(text, max) {
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : cut.length).replace(/[\s,;:.–—-]+$/, '')}…`
}
function composeTitle(title, siteName) {
  if (!title || title === siteName) return trimAtWord(siteName, TITLE_MAX)
  if (title.includes(siteName)) return trimAtWord(title, TITLE_MAX)
  const full = `${title} | ${siteName}`
  return full.length <= TITLE_MAX ? full : trimAtWord(title, TITLE_MAX)
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A Sanity image as a 1200×630 crop around the hotspot (as pageSeo.ts and SiteLayout.vue build it). */
function shareImageUrl(img, projectId, dataset) {
  if (!img?.asset?._ref) return ''
  return createImageUrlBuilder({ projectId, dataset }).image(img).width(1200).height(630).fit('crop').auto('format').url()
}

const queries = JSON.parse(fs.readFileSync(new URL('../src/sanity-queries.json', import.meta.url), 'utf-8'))

/** The URL useSanity's buildUrl makes for a query (no params). */
function queryUrl(env, query) {
  const apiVersion = env.VITE_SANITY_API_VERSION || '2024-01-01'
  const url = new URL(`https://${env.VITE_SANITY_PROJECT_ID}.apicdn.sanity.io/v${apiVersion}/data/query/${env.VITE_SANITY_DATASET || 'production'}`)
  url.searchParams.set('query', query)
  return url.toString()
}

// HeroSection.vue: same widths, quality and format
const HERO_WIDTHS = [640, 960, 1280, 1920, 2560]
function heroSrcset(img, projectId, dataset) {
  if (!img?.asset?._ref) return ''
  const b = createImageUrlBuilder({ projectId, dataset })
  return HERO_WIDTHS.map((w) => `${b.image(img).width(w).auto('format').quality(75).url()} ${w}w`).join(', ')
}

async function fetchStudio(env) {
  const projectId = env.VITE_SANITY_PROJECT_ID
  if (!projectId) return { pages: {}, settings: {} }
  const dataset = env.VITE_SANITY_DATASET || 'production'
  const query = `{
    "pages": *[_type in ["page", "legalPage"] && defined(slug.current) && !(_id in path("drafts.**"))]{
      _type, "slug": slug.current, seoTitle, seoDescription, "shareImage": shareImage{ asset, crop, hotspot },
      "hero": sections[0]{ _type, "image": image{ asset, crop, hotspot } }
    },
    "settings": *[_type == "siteSettings" && !(_id in path("drafts.**"))][0]{ siteName, "shareImage": shareImage{ asset, crop, hotspot } }
  }`
  const url = `https://${projectId}.apicdn.sanity.io/v2024-01-01/data/query/${dataset}?query=${encodeURIComponent(query)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const { result } = await res.json()
  const img = (i) => shareImageUrl(i, projectId, dataset)
  const pages = Object.fromEntries((result?.pages ?? []).map((p) => [
    p.slug.startsWith('/') ? p.slug : `/${p.slug}`,
    {
      title: p.seoTitle, description: p.seoDescription, image: img(p.shareImage),
      heroSrcset: p.hero?._type === 'heroSection' ? heroSrcset(p.hero.image, projectId, dataset) : '',
      // Legal pages load through their own query; only `page` documents use queries.page
      isPage: p._type === 'page',
    },
  ]))
  return { pages, settings: { siteName: result?.settings?.siteName, image: img(result?.settings?.shareImage) } }
}

export async function writeShareTags({ env, siteUrl, routes }) {
  const fallbacks = JSON.parse(fs.readFileSync(new URL('../src/seo-pages.json', import.meta.url), 'utf-8'))
  let studio = { pages: {}, settings: {} }
  try {
    studio = await fetchStudio(env)
  } catch (err) {
    console.warn(`share-tags: using the built-in copy only (${err.message})`)
  }
  const siteName = studio.settings.siteName || 'The Gate: A Meeting Venue'
  const defaultImage = `${siteUrl}/og-image.png`
  const shell = fs.readFileSync('dist/index.html', 'utf-8')
  if (!shell.includes('</head>')) throw new Error('share-tags: dist/index.html has no </head>')

  for (const route of routes) {
    const own = studio.pages[route] || {}
    const fb = fallbacks[route] || {}
    const title = composeTitle(own.title || fb.title || '', siteName)
    const description = trimAtWord(own.description || fb.description || '', DESCRIPTION_MAX)
    const image = own.image || studio.settings.image || defaultImage
    const url = `${siteUrl}${route === '/' ? '' : route}`
    const tags = [
      ['link', { rel: 'canonical', href: url }],
      ...(description ? [['meta', { name: 'description', content: description }]] : []),
      ['meta', { property: 'og:type', content: 'website' }],
      ['meta', { property: 'og:site_name', content: siteName }],
      ['meta', { property: 'og:title', content: title }],
      ...(description ? [['meta', { property: 'og:description', content: description }]] : []),
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:locale', content: 'en_US' }],
      ['meta', { property: 'og:image', content: image }],
      ['meta', { property: 'og:image:width', content: '1200' }],
      ['meta', { property: 'og:image:height', content: '630' }],
      ...(image === defaultImage ? [['meta', { property: 'og:image:alt', content: DEFAULT_IMAGE_ALT }]] : []),
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:title', content: title }],
      ...(description ? [['meta', { name: 'twitter:description', content: description }]] : []),
      ['meta', { name: 'twitter:image', content: image }],
    ].map(([tag, attrs]) => `<${tag} data-static-seo ${Object.entries(attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(' ')} />`)

    // Early loading (kept by the app, unlike the share tags): content first, then the hero photo
    const early = []
    if (env.VITE_SANITY_PROJECT_ID) {
      const qs = [...(own.isPage ? [queries.page.replace('__SLUG__', route)] : []), queries.siteSettings, queries.navigation]
      for (const q of qs) early.push(`<link rel="preload" as="fetch" crossorigin="anonymous" href="${esc(queryUrl(env, q))}" />`)
      if (own.heroSrcset) early.push(`<link rel="preload" as="image" fetchpriority="high" imagesrcset="${esc(own.heroSrcset)}" imagesizes="100vw" />`)
    }

    const html = shell
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace('</head>', `    ${[...early, ...tags].join('\n    ')}\n  </head>`)
    // "/" stays index.html (also the SPA fallback for every other path); the rest become about.html etc.
    fs.writeFileSync(route === '/' ? 'dist/index.html' : `dist${route}.html`, html)
  }
  console.log(`share-tags: link-preview tags written for ${routes.length} page(s)`)
}
