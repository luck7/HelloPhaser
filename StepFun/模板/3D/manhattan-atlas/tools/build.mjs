import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const target=path.resolve(process.argv[2]||'site');
const verify=process.argv.includes('--verify-only');
const read=(p)=>fs.readFileSync(path.join(root,p));
const manifest=JSON.parse(read('manifest.json'));
for(const [file,expected] of Object.entries(manifest.sha256)){
 const actual=createHash('sha256').update(read(file)).digest('hex');
 if(actual!==expected)throw Error('Checksum mismatch: '+file);
}
if(verify){console.log('Verified '+Object.keys(manifest.sha256).length+' assets.');process.exit(0)}
if(target===path.resolve(root)||fs.existsSync(path.join(target,'index.html')))throw Error('Choose a new output directory.');
const tree=JSON.parse(read('ui/layout.json'));const voids=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function render(n){
 if(typeof n==='string')return esc(n);
 const attr=Object.entries(n.attrs||{}).map(([k,v])=>' '+k+'="'+esc(v).replaceAll('"','&quot;')+'"').join('');
 const tag='<'+n.tag+attr+'>';if(voids.has(n.tag))return tag;
 const inside=(n.children||[]).map(render).join('');
 return tag+inside+'</'+n.tag+'>';
}
fs.mkdirSync(target,{recursive:true});fs.cpSync(path.join(root,'runtime'),path.join(target,'runtime'),{recursive:true});fs.mkdirSync(path.join(target,'ui'),{recursive:true});
for(const f of ['style.css','favicon.svg'])fs.copyFileSync(path.join(root,'ui',f),path.join(target,'ui',f));
fs.writeFileSync(path.join(target,'index.html'),'<!doctype html>\n'+render(tree));
console.log('Created '+path.join(target,'index.html'));

