// Builds the static, crawlable site from src/app.html.
// Usage (from repo root): node tools/build.js
// Needs Playwright (Chromium). Writes one index.html per page, 404.html, sitemap.xml, robots.txt, llms.txt, og.png.
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const ROOT=path.resolve(__dirname,'..');const BASE='https://nuforged.com';
const tpl=fs.readFileSync(path.join(ROOT,'src/app.html'),'utf8');
const seo=require('./seo.js');
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
(async()=>{
 const b=await chromium.launch();const ctx=await b.newContext();
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());
  if(u.host=='nf.local'){if(/\.[a-z0-9]+$/i.test(u.pathname))return r.fulfill({status:404,body:''});return r.fulfill({status:200,contentType:'text/html',body:tpl})}
  return r.abort()});
 if(process.env.NF_TODAY)await ctx.addInitScript(d=>{window.NF_TODAY=d},process.env.NF_TODAY);
 const p=await ctx.newPage();
 // collect routes from the app itself
 await p.goto('http://nf.local/');await p.waitForFunction(()=>window.__NF);
 const info=await p.evaluate(()=>({PATHS:__NF.PATHS,SLUG:__NF.SLUG,POSTS:__NF.POSTS.map(x=>({id:x.id,pub:x.pub,min:x.min,hu:{t:x.hu.t,d:x.hu.d},en:{t:x.en.t,d:x.en.d}})),FAQS:__NF.FAQS}));
 const routes=[];
 for(const l of ['hu','en']){for(const k in info.PATHS[l])routes.push({l,page:k,path:info.PATHS[l][k]});
  for(const {id} of info.POSTS)routes.push({l,page:'post-'+id,path:(l=='en'?'/en/blog/':'/blog/')+info.SLUG[id][l]+'/'})}
 const alt=r=>{const other=routes.find(x=>x.l!=r.l&&x.page==r.page);return {hu:r.l=='hu'?r.path:other.path,en:r.l=='en'?r.path:other.path}};
 const SEOMAP={};for(const r of routes){const m=seo.meta(r,info);SEOMAP[r.path]={title:m.title,desc:m.desc}}
 const og=BASE+'/og.png';
 const out=[];
 for(const r of routes){
  await p.goto('http://nf.local'+r.path);await p.waitForFunction(()=>window.__NF);await p.waitForTimeout(150);
  const snap=await p.evaluate(()=>__NF.snapshot());
  if(snap.page!=r.page||snap.lang!=r.l)throw new Error('route mismatch '+r.path+' '+snap.page);
  const m=seo.meta(r,info);const a=alt(r);const url=BASE+r.path;
  const head=[`<title>${esc(m.title)}</title>`,`<meta name="description" content="${esc(m.desc)}">`,
   `<meta name="robots" content="${m.noindex?'noindex, follow':'index, follow, max-image-preview:large, max-snippet:-1'}">`,
   `<link rel="canonical" href="${url}">`,
   `<link rel="alternate" hreflang="hu" href="${BASE+a.hu}">`,`<link rel="alternate" hreflang="en" href="${BASE+a.en}">`,`<link rel="alternate" hreflang="x-default" href="${BASE+a.hu}">`,
   `<meta property="og:type" content="${r.page.startsWith('post-')?'article':'website'}">`,`<meta property="og:site_name" content="NuForged">`,
   `<meta property="og:locale" content="${r.l=='hu'?'hu_HU':'en_GB'}">`,`<meta property="og:locale:alternate" content="${r.l=='hu'?'en_GB':'hu_HU'}">`,
   `<meta property="og:title" content="${esc(m.title)}">`,`<meta property="og:description" content="${esc(m.desc)}">`,`<meta property="og:url" content="${url}">`,
   `<meta property="og:image" content="${og}">`,`<meta property="og:image:width" content="1200">`,`<meta property="og:image:height" content="630">`,
   `<meta name="twitter:card" content="summary_large_image">`,
   `<meta name="author" content="Buza Tamás">`,
   `<script type="application/ld+json">${JSON.stringify(seo.ld(r,info,m,url)).replace(/</g,'\\u003c')}</script>`,
   `<script>window.NF_SEO=${JSON.stringify(SEOMAP).replace(/</g,'\\u003c')};</script>`].join('\n');
  let html=tpl.replace('<!--SEO-->',head).replace('<html lang="hu"><!--HTMLLANG-->',`<html lang="${r.l}">`)
   .replace('<!--MAIN-->',()=>snap.main).replace('<!--FOOT-->',()=>snap.foot).replace('<!--MLIST-->',()=>snap.mlist);
  const file=path.join(ROOT,r.path,'index.html');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,html);
  out.push({r,m,a});
  if(r.l=='hu'&&r.page=='home'){ // 404 page: same app, not indexed
   fs.writeFileSync(path.join(ROOT,'404.html'),html.replace(/<meta name="robots"[^>]*>/,'<meta name="robots" content="noindex">').replace(/<link rel="canonical"[^>]*>\n/,''));}
 }
 // sitemap
 const today=new Date().toISOString().slice(0,10);
 const sm=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">'];
 for(const {r,m,a} of out){if(m.noindex)continue;sm.push(`<url><loc>${BASE+r.path}</loc><lastmod>${m.lastmod||today}</lastmod><xhtml:link rel="alternate" hreflang="hu" href="${BASE+a.hu}"/><xhtml:link rel="alternate" hreflang="en" href="${BASE+a.en}"/><xhtml:link rel="alternate" hreflang="x-default" href="${BASE+a.hu}"/></url>`)}
 sm.push('</urlset>');fs.writeFileSync(path.join(ROOT,'sitemap.xml'),sm.join('\n')+'\n');
 fs.writeFileSync(path.join(ROOT,'robots.txt'),seo.robots(BASE));
 fs.writeFileSync(path.join(ROOT,'llms.txt'),seo.llms(BASE,info,routes));
 // og image
 // og.png only when missing or NF_OG=1, so local and CI builds do not keep rewriting it
 if(process.env.NF_OG||!fs.existsSync(path.join(ROOT,"og.png"))){const op=await b.newPage({viewport:{width:1200,height:630}});
 await op.setContent(seo.ogHTML(tpl));await op.waitForTimeout(300);await op.screenshot({path:path.join(ROOT,'og.png')});}
 await b.close();console.log('built',out.length,'pages');
})().catch(e=>{console.error(e);process.exit(1)});
