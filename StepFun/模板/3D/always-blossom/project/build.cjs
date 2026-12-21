const fs=require('fs'),path=require('path');
const deps=process.env.ATELIER_MODULES||path.join(__dirname,'node_modules');
const esbuild=require(require.resolve('esbuild',{paths:[deps,path.dirname(deps)]}));
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const assets=Object.fromEntries(['atelier','light','ink'].map(name=>[name,'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets',name+'.webp')).toString('base64')]));
async function build(){
const resolvePlugin={name:'local-modules',setup(b){
 b.onResolve({filter:/.*/},a=>{
   if(require('node:module').isBuiltin(a.path))return {path:a.path,external:true};
   const relative=a.path.startsWith('.')||path.isAbsolute(a.path);
   let resolved=relative?require.resolve(path.resolve(a.importer?path.dirname(a.importer):__dirname,a.path)):require.resolve(a.path,{paths:[a.importer?path.dirname(a.importer):deps,deps]});
   if(a.path==='three')resolved=path.join(deps,'three/build/three.module.js');
   if(a.path==='paperlab')resolved=path.join(deps,'paperlab/dist/index.js');
   return {path:resolved,namespace:'local',sideEffects:!(resolved.includes('node_modules')&&!/react|scheduler/.test(resolved))}
 });
 b.onLoad({filter:/.*/,namespace:'local'},a=>({contents:fs.readFileSync(a.path,'utf8'),loader:a.path.endsWith('.jsx')?'jsx':a.path.endsWith('.json')?'json':'js'}))
}};
const bundle=entry=>esbuild.build({entryPoints:[path.join(__dirname,entry)],plugins:[resolvePlugin],bundle:true,write:false,minify:true,legalComments:'inline',define:{'process.env.NODE_ENV':'"production"'},target:'es2020',logLevel:'warning'});
const [result,worker]=await Promise.all([bundle('app.jsx'),bundle('bouquet-worker.js')]);
const js=['window.ART='+JSON.stringify(assets),'window.bouquetWorkerSource='+JSON.stringify(worker.outputFiles[0].text),read('flowers-data.js'),read('wrapper.js'),result.outputFiles[0].text].join('\n;\n').replace(/<\/script/gi,'<\\/script');
const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#302d25"><title>Always Blossom · Floral Atelier</title><style>:root{--bg:url('+assets.atelier+')}'+read('style.css')+'</style></head><body><div id="root"></div><script>'+js+'</script></body></html>';
fs.mkdirSync(path.join(__dirname,'dist'),{recursive:true});fs.writeFileSync(path.join(__dirname,'dist','index.html'),html);
}build().catch(e=>{console.error(e.message);process.exitCode=1});
