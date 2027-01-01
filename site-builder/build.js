// Turns the Shopify theme in this branch into the static website at codedbyira.github.io.
// Usage: node build.js <theme folder> <site folder> <public url>
const fs = require('fs');
const path = require('path');
const { Liquid } = require('liquidjs');

const [, , THEME, SITE, URL_ = 'https://codedbyira.github.io/'] = process.argv;
const SHOP_ID = '102402294128';
const CDN = `https://cdn.shopify.com/s/files/1/${SHOP_ID.match(/.{4}/g).join('/')}/files/`;
const STATIC = path.join(__dirname, 'static');
const warn = (text) => console.log(`::warning::${text}`);
const read = (file) => fs.readFileSync(path.join(THEME, file), 'utf8');
const json = (file) => JSON.parse(read(file).replace(/^\s*\/\*[\s\S]*?\*\//, '')); // Shopify adds a comment on top
const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const themeFiles = new Set();
const shopImages = new Map(); // file name in Shopify Files -> file name on the site
const imagePath = (value) => {
  const name = /^shopify:\/\/shop_images\/(.+)$/.exec(String(value))?.[1];
  if (!name) return String(value);
  const local = `shop-${name.replace(/[^\w.-]/g, '-')}`;
  shopImages.set(name, local);
  return `assets/${local}`;
};

/* ---- Settings ---- */
const defaults = (list) => Object.fromEntries((list || []).filter((s) => s.id).map((s) => [s.id, s.default ?? null]));
const font = (handle, fallback) => {
  const match = /^(.+)_([nio])(\d)$/.exec(handle || fallback);
  return {
    family: `"${match[1].split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')}"`,
    name: match[1].split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
    weight: Number(match[3]) * 100,
    style: match[2] === 'n' ? 'normal' : 'italic',
    fallback_families: 'sans-serif',
  };
};
const data = json('config/settings_data.json');
const current = typeof data.current === 'string' ? data.presets[data.current] : data.current;
const settings = {};
json('config/settings_schema.json').forEach((group) => Object.assign(settings, defaults(group.settings)));
Object.assign(settings, current);
settings.sp_heading_font = font(settings.sp_heading_font, 'work_sans_n8');
settings.sp_body_font = font(settings.sp_body_font, 'dm_sans_n4');

/* ---- Liquid, with the Shopify parts this theme uses ---- */
const engine = new Liquid({ root: [path.join(THEME, 'snippets')], partials: [path.join(THEME, 'snippets')], extname: '.liquid' });
engine.registerTag('style', {
  parse(token, rest) {
    this.templates = [];
    const stream = this.liquid.parser.parseStream(rest).on('tag:endstyle', () => stream.stop()).on('template', (t) => this.templates.push(t)).on('end', () => { throw new Error('style tag not closed'); });
    stream.start();
  },
  *render(context, emitter) {
    emitter.write('<style>');
    yield this.liquid.renderer.renderTemplates(this.templates, context, emitter);
    emitter.write('</style>');
  },
});
const filters = {
  asset_url: (file) => { themeFiles.add(file); return `assets/${file}`; },
  stylesheet_tag: () => '',
  inline_asset_content: (file) => read(`assets/${file}`),
  font_face: () => '',
  font_modify: (value) => value,
  color_darken: (color, amount) => `color-mix(in srgb, ${color}, #000 ${amount * 1.6}%)`,
  handleize: (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  t: (text) => text,
  image_url: (value) => imagePath(value),
  image_tag: (src, ...args) => {
    const options = Object.fromEntries(args.filter(Array.isArray));
    const attributes = ['class', 'loading', 'fetchpriority'].filter((name) => options[name]).map((name) => ` ${name}="${esc(options[name])}"`).join('');
    return `<img src="${esc(src)}" alt="${esc(options.alt)}"${attributes}>`;
  },
  payment_type_svg_tag: () => '',
};
Object.entries(filters).forEach(([name, filter]) => engine.registerFilter(name, filter));

const globals = {
  settings,
  shop: { name: 'Ira Gohel', policies: [], enabled_payment_types: [], customer_accounts_enabled: false },
  routes: { root_url: '/', cart_url: '#', search_url: '#', account_url: '#' },
  cart: 'empty', empty: 'empty', request: { path: '/' },
};

async function renderGroup(file, required) {
  const group = json(file);
  let html = '';
  for (const id of group.order) {
    const section = group.sections[id];
    if (!section || section.disabled) continue;
    if (!/^sp-/.test(section.type) || !fs.existsSync(path.join(THEME, `sections/${section.type}.liquid`))) {
      warn(`Section "${id}" (${section.type}) needs Shopify, so it is not on the public site.`);
      continue;
    }
    const source = read(`sections/${section.type}.liquid`);
    const schema = JSON.parse(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/.exec(source)[1]);
    const values = { ...defaults(schema.settings), ...section.settings };
    if (values.menu) {
      warn(`"${id}" uses a Shopify menu. The public site shows the link blocks instead.`);
      values.menu = null;
    }
    const blocks = (section.block_order || []).filter((key) => section.blocks[key] && !section.blocks[key].disabled).map((key) => {
      const block = section.blocks[key];
      return { id: key, type: block.type, shopify_attributes: '', settings: { ...defaults(schema.blocks?.find((b) => b.type === block.type)?.settings), ...block.settings } };
    });
    const body = await engine.parseAndRender(source.replace(/{%-?\s*schema[\s\S]*$/, ''), { ...globals, section: { id, settings: values, blocks } }, { globals });
    const css = [].concat(section.custom_css || []).join('\n');
    html += `<div id="shopify-section-${id}" class="shopify-section">${css ? `<style>#shopify-section-${id} { ${css} }</style>` : ''}${body}</div>\n`;
  }
  if (required && !html) throw new Error(`${file} gave an empty page, so the site was left as it is.`);
  return html;
}

const shopLink = (html) => html
  .replace(/<a class="sp-iconbtn" id="cart-icon-bubble"[\s\S]*?<\/a>/g, '')
  .replace(/href="\/#/g, 'href="#')
  .replace(/href="(?:\/|shopify:\/\/[^"]*)"/g, 'href="#top"')
  .replace(/\n\s*\n+/g, '\n');

(async () => {
  const header = await renderGroup('sections/header-group.json');
  const main = await renderGroup('templates/index.json', true);
  const footer = await renderGroup('sections/footer-group.json');
  const styles = await engine.parseAndRender(read('snippets/sp-styles.liquid'), globals, { globals });
  const body = shopLink(`${header}<main class="content-for-layout">\n${main}</main>\n${footer}`).replace(/(<p>(?:&copy;|©) )\d{4}/, '$1<span id="year">' + new Date().getFullYear() + '</span>');

  /* Fonts: the two default families are bundled, others come from Google Fonts */
  const bundled = { 'Work Sans': [800], 'DM Sans': [400] };
  const google = [[settings.sp_heading_font, [settings.sp_heading_font.weight]], [settings.sp_body_font, [settings.sp_body_font.weight, 500, 600, 700]]]
    .filter(([f]) => !bundled[f.name]?.includes(f.weight))
    .map(([f, weights]) => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${f.name.replace(/ /g, '+')}:wght@${[...new Set(weights)].sort().join(';')}&amp;display=swap">\n`).join('');

  const css = `@font-face { font-family: "Work Sans"; font-weight: 800; font-display: swap; src: url(work-sans-800.woff2) format("woff2"); }
@font-face { font-family: "DM Sans"; font-weight: 400 700; font-display: swap; src: url(dm-sans.woff2) format("woff2"); }
*, *::before, *::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; color: var(--sp-ink); font-family: var(--sp-body); }
button { font: inherit; }
${read('assets/solar-pop.css')}`;

  const text = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const intro = text(/<p class="sp-hero__text">([\s\S]*?)<\/p>/.exec(main)?.[1] || 'Portfolio of Ira Gohel, Shopify Developer.');
  const title = 'Ira Gohel | Shopify Developer';
  const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<meta name="description" content="${intro.replace(/"/g, '&quot;')}">
<meta name="theme-color" content="${settings.sp_cream}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${intro.replace(/"/g, '&quot;')}">
<meta property="og:url" content="${URL_}">
<meta property="og:image" content="${URL_}assets/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${URL_}">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
${google}<link rel="stylesheet" href="assets/style.css">
${styles.replace(/url\('assets\//g, "url('assets/")}
<script src="assets/site.js" defer></script>
</head>
<body id="top" class="gradient${settings.sp_motion ? ' sp-motion' : ''}">
${body}<script>document.getElementById('year')&&(document.getElementById('year').textContent=new Date().getFullYear())</script>
</body>
</html>
`;

  /* Fetch everything first. The old site is replaced only when all of it worked. */
  const downloads = await Promise.all([...shopImages].map(async ([name, local]) => {
    const response = await fetch(`${CDN}${encodeURIComponent(name)}?width=1600`);
    if (!response.ok) throw new Error(`Picture "${name}" could not be downloaded (${response.status}).`);
    return [local, Buffer.from(await response.arrayBuffer())];
  }));
  const assets = path.join(SITE, 'assets');
  fs.rmSync(assets, { recursive: true, force: true });
  fs.mkdirSync(assets, { recursive: true });
  fs.cpSync(STATIC, assets, { recursive: true });
  themeFiles.forEach((file) => fs.copyFileSync(path.join(THEME, 'assets', file), path.join(assets, file)));
  downloads.forEach(([local, buffer]) => fs.writeFileSync(path.join(assets, local), buffer));
  fs.writeFileSync(path.join(assets, 'style.css'), css);
  fs.writeFileSync(path.join(assets, 'site.js'), read('assets/solar-pop.js'));
  fs.writeFileSync(path.join(SITE, 'index.html'), page);
  console.log(`Built ${page.length} characters, ${fs.readdirSync(assets).length} files, ${downloads.length} pictures from Shopify.`);
})().catch((error) => {
  console.error(`::error::${error.message}`);
  process.exit(1);
});
