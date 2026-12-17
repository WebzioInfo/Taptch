import fs from 'node:fs';
const pages = JSON.parse(fs.readFileSync('src/config/discovery.json','utf8'));
const shell = fs.readFileSync('dist/index.html','utf8');
// Vercel serves index.html before matching a root rewrite. Keep the neutral shell for deep links.
fs.writeFileSync('dist/app-shell.html', shell);
const site = 'https://www.taptch.com';
const image = site + '/assets/products/premium-product-lineup.webp';
const escape = text => text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const links = Object.entries(pages).map(([path,[title]]) => '<a href="'+path+'">'+escape(title.split(' | ')[0])+'</a>').join(' · ');
for (const [path,[title,summary]] of Object.entries(pages)) {
  const url = site + path;
  const schema = {
    '@context':'https://schema.org',
    '@graph':[
      {'@type':'Organization','@id':site+'/#brand',name:'Taptch',url:site+'/',sameAs:['https://www.instagram.com/taptch/'],logo:site+'/apple-touch-icon.png'},
      {'@type':'WebSite','@id':site+'/#site',name:'Taptch',url:site+'/',publisher:{'@id':site+'/#brand'}},
      {'@type':['/shop','/templates'].includes(path)?'CollectionPage':'WebPage',url,name:title,description:summary,isPartOf:{'@id':site+'/#site'}}
    ]
  };
  const head = [
    '<title>'+escape(title)+'</title>',
    '<link rel="canonical" href="'+url+'">',
    '<meta name="description" content="'+escape(summary)+'">',
    ...Object.entries({title,description:summary,url,type:'website',site_name:'Taptch',image}).map(([k,v])=>'<meta property="og:'+k+'" content="'+escape(v)+'">'),
    '<meta name="twitter:card" content="summary_large_image">',
    '<script type="application/ld+json" data-seo="taptch-schema">'+JSON.stringify(schema).replaceAll('<','\\u003c')+'</script>'
  ].join('\n');
  const html = shell.replace(/<title>.*?<\/title>/,'').replace(/<meta name="description"[^>]*>/,'')
    .replace('</head>',head+'\n</head>')
    .replace('<div id="root"></div>', '<div id="root"><main><h1>'+escape(title)+'</h1><p>'+escape(summary)+'</p><nav>'+links+'</nav></main></div>');
  if (path === '/') fs.writeFileSync('dist/index.html', html);
  fs.writeFileSync('dist/discovery-'+(path.slice(1)||'home')+'.html',html);
}
fs.writeFileSync('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+Object.keys(pages).map(p=>'<url><loc>'+site+p+'</loc></url>').join('\n')+'\n</urlset>');
fs.writeFileSync('dist/llms.txt','# Taptch\n\n> '+pages['/'][1]+'\n\n'+Object.entries(pages).map(([path,[title,text]])=>'- ['+title+']('+site+path+'): '+text).join('\n')+'\n- [Instagram @taptch](https://www.instagram.com/taptch/)\n');
