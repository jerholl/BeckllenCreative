/**
 * Generates feed.xml (RSS 2.0) from Sanity blog posts.
 * Run: node scripts/generate-feed.js
 * Use the output feed.xml for social automation (Zapier, IFTTT, Buffer, etc.)
 */

const fs = require('fs')
const path = require('path')

const SITE_URL = 'https://beckllencreative.com'
const BLOG_URL = `${SITE_URL}/blog`
const FEED_PATH = path.join(__dirname, '..', 'feed.xml')

const SANITY_CONFIG = {
  projectId: '1bc130p1',
  dataset: 'production',
  apiVersion: '2024-02-24'
}

const LEGACY_SLUGS = new Set([
  'isn-t-it-weird',
  'hotels-and-marketing',
  'is-marketing-in-hospitality-important',
  'what-is-brand-storytelling'
])

const FALLBACK_POSTS = [
  { slug: 'why-shooting-on-twos-feels-alive', title: 'Why Shooting on Twos Still Beats Hyper-Smooth 60fps', excerpt: 'At 12 frames per second on a real soundstage, the viewer’s eye fills in gravity, breath, and intention—a lesson we carry straight into 3D CG.', image: `${SITE_URL}/assets/hero-stage.jpg`, date: '2026-11-18' },
  { slug: '3d-printed-replacement-faces-guide', title: 'Inside Our 12K Resin Replacement-Face Pipeline', excerpt: 'How ZBrush sculpting, matte 12K resin prints, and tiny neodymium magnets let hand-built puppets act with expressive range.', image: `${SITE_URL}/assets/studio-workbench.jpg`, date: '2026-10-29' },
  { slug: 'tactile-shaders-in-3d-animation', title: 'Making 3D CG Feel Like Painted Wood, Felt & Clay', excerpt: 'Scanning real Monster Clay thumbprints, building wool fuzz cards, and breaking sterile CG perfection on Origami Koi.', image: `${SITE_URL}/assets/film-neon-koi.jpg`, date: '2026-10-12' },
  { slug: 'lighting-miniature-sets-like-imax', title: 'Lighting 1:6 Miniature Sets Like Full-Scale Cinema', excerpt: 'Lessons from Midnight Viaduct: why tiny practical bulbs, black wrap flags, and macro lens discipline sell real monumental scale.', image: `${SITE_URL}/assets/film-night-train.jpg`, date: '2026-09-22' }
]

function escapeXml(str) {
  if (!str) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function toRfc2822(dateStr) {
  const d = new Date(dateStr)
  return d.toUTCString()
}

function buildItem(post) {
  const link = `${SITE_URL}/article?slug=${encodeURIComponent(post.slug)}`
  const pubDate = toRfc2822(post.date)
  const desc = escapeXml(post.excerpt || post.title)
  const title = escapeXml(post.title)
  const image = post.image ? `\n    <enclosure url="${escapeXml(post.image)}" type="image/jpeg"/>` : ''
  return `  <item>
    <title>${title}</title>
    <link>${link}</link>
    <guid isPermaLink="true">${link}</guid>
    <description>${desc}</description>
    <pubDate>${pubDate}</pubDate>${image}
  </item>`
}

async function fetchPosts() {
  const query = encodeURIComponent(`
    *[_type == "post"] | order(coalesce(publishedAt, _createdAt) desc) {
      "slug": slug.current, title,
      "excerpt": pt::text(body)[0..200],
      "image": mainImage.asset->url,
      "date": coalesce(publishedAt, _createdAt)
    }
  `)
  const url = `https://${SANITY_CONFIG.projectId}.api.sanity.io/v${SANITY_CONFIG.apiVersion}/data/query/${SANITY_CONFIG.dataset}?query=${query}`
  try {
    const res = await fetch(url)
    const json = await res.json()
    const active = (json.result || []).filter(p => p?.slug && !LEGACY_SLUGS.has(p.slug))
    if (active.length > 0) return active
  } catch (e) {
    console.warn('Sanity fetch failed, using fallback:', e.message)
  }
  return FALLBACK_POSTS
}

async function main() {
  const posts = await fetchPosts()
  const items = posts.map(buildItem).join('\n')
  const lastBuild = toRfc2822(new Date())

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Beckllen Creative Journal</title>
    <link>${BLOG_URL}</link>
    <description>Dispatches from our 3D and stop-motion animation soundstage: puppet fabrication, look-dev, and miniature cinematography.</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`

  fs.writeFileSync(FEED_PATH, xml, 'utf8')
  console.log(`✓ feed.xml generated with ${posts.length} posts`)
}

main().catch(err => {
  console.error(err)
  process.exit(1)
})
