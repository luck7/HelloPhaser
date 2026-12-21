import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import * as THREE from 'three';
import {Studio,costs} from './studio';
import {ShopWindow} from './cover.jsx';
import {createFlowerFactory} from './flowers';
window.THREE=THREE;
window.makeFlower=createFlowerFactory(window.flowerCatalog,window.flowerMeshesEncoded);
window.flowerThumb=(i,v=0)=>window.flowerThumbs[i][+!!v];
window.flowerWholeThumb=(i,v=0)=>window.flowerWholeThumbs[i][+!!v];
window.flowerStamp=(i,v=0)=>window.flowerStamps[i][+!!v];
const catalog=window.flowerCatalog,pad=n=>String(n).padStart(2,'0');
const sets=[
 {name:'Morning Dew',stems:[[1,0],[4,0],[7,0],[10,0],[12,0],[17,0],[21,0],[7,0]]},
 {name:'Blush Note',stems:[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[6,0],[7,0]]},
 {name:'Blue Hour',stems:[[5,0],[6,0],[9,0],[15,0],[20,0],[21,0],[4,0],[17,0]]},
 {name:'Wild Meadow',stems:[[8,1],[11,0],[14,0],[16,0],[7,0],[13,1],[9,0],[23,0]]}
];
const ev={};let audio;
function AddMark({added=false}){
 return <span className={'add-mark'+(added?' checked':'')} aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" focusable="false"><path d={added?'M3.5 8.1 6.6 11.2 12.5 4.8':'M8 3.5v9M3.5 8h9'} stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
}
function playSound(kind){if(!ev.sound)return;try{audio??=new AudioContext();audio.resume();
  const t=audio.currentTime,g=audio.createGain();g.connect(audio.destination);
  if(kind==='paper'){const b=audio.createBuffer(1,audio.sampleRate*.20,audio.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()-.5)*.15;const s=audio.createBufferSource(),f=audio.createBiquadFilter();s.buffer=b;f.type='highpass';f.frequency.value=2200;s.connect(f);f.connect(g);g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+.19);s.start()}else{const osc=audio.createOscillator();osc.frequency.setValueAtTime(kind==='finish'?780:575,t);osc.frequency.exponentialRampToValueAtTime(kind==='finish'?1030:710,t+.14);osc.connect(g);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.033,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.25);osc.start();osc.stop(t+.26)}
}catch{}}
function App(){
 const [entered,enter]=useState(false),[stage,phase]=useState('choose'),[order,put]=useState([]),[name,setName]=useState(''),[note,setNote]=useState('Just because.'),[open,drawer]=useState(true),[tab,setTab]=useState('flowers'),[query,search]=useState(''),[shades,shade]=useState({}),[detail,inspect]=useState(null),[count,setCount]=useState(0),[sound,setSound]=useState(false),[err,error]=useState(''),[toast,notify]=useState(''),[editNote,setEditNote]=useState(false);
 const host=useRef(null),engine=useRef(null),timer=useRef(null),heldOrder=useRef(null),barTitle=useRef(null);
 const [closeView,setCloseView]=useState(false);ev.sound=sound;
 const [justAdded,markAdded]=useState(null);
 const say=t=>{notify(t);clearTimeout(timer.current);timer.current=setTimeout(()=>notify(''),2000)};
 useEffect(()=>{if(!entered||engine.current)return;try{engine.current=new Studio(host.current,{phase,count:setCount,sound:playSound});engine.current.data(order,name,note)}catch(e){console.error(e);error('The 3D studio needs WebGL. Enable graphics acceleration and reload.')}},[entered]);
 useEffect(()=>{engine.current?.data(order,name,note)},[order,name,note]);
 const closeInspect=()=>{engine.current?.hidePreview();inspect(null)};
 const showFlowers=()=>{closeInspect();drawer(true);setTab('flowers');setEditNote(false);requestAnimationFrame(()=>barTitle.current?.focus({preventScroll:true}))};
 const inspectFlower=(i,v=shades[i]||0)=>{if(!engine.current)return;setCloseView(false);engine.current.inspect({i,v},false);inspect(i);if(innerWidth<760)drawer(false)};
 const chooseShade=(i,v)=>{shade(p=>({...p,[i]:v}));if(detail===i)engine.current?.inspect({i,v},closeView)};
 const add=(i,v=shades[i]||0)=>{if(order.length>=8){say('Eight stems selected. Remove one to swap.');return}put(a=>a.length<8?[...a,{i,v}]:a);playSound('paper');
   markAdded({i,v});say(catalog[i].name+' added to receipt · '+(order.length+1)+' / 8')};
 const apply=s=>{put(s.stems.map(([i,v])=>({i,v})));closeInspect();say(s.name+' selected')};
 const start=()=>{if(order.length!==8||!engine.current)return;closeInspect();clearTimeout(timer.current);notify('');markAdded(null);drawer(false);setEditNote(false);setCount(0);phase('scan');engine.current.start();playSound('paper')};
 useEffect(()=>{if(stage==='choose'&&order.length===8&&order!==heldOrder.current)start()},[order,stage]);
 const edit=()=>{heldOrder.current=order;engine.current.reset();phase('choose');setCount(0);search('');showFlowers();setTab('order')};
 const fresh=()=>{engine.current.reset();heldOrder.current=null;put([]);shade({});search('');clearTimeout(timer.current);notify('');phase('choose');setCount(0);showFlowers()};
 const removeStem=i=>{put(order.filter((_,j)=>i!==j));search('');showFlowers()};
 const missing=8-order.length,step=['choose','scan','gather','ready'].indexOf(stage);
 const shown=catalog.map((f,i)=>i).filter(i=>(catalog[i].name+' '+catalog[i].shades.join(' ')).toLowerCase().includes(query.trim().toLowerCase()));
 const setCard=s=><button className="set-card" key={s.name} onClick={()=>apply(s)}><div className="mini-bouquet">{s.stems.slice(0,5).map(([i,v],k)=><img key={k} style={{'--k':k-2}} src={flowerThumb(i,v)} alt=""/>)}</div><span>{s.name}</span><b>＋</b></button>;
 return <>{!entered?<main className="cover">
   <ShopWindow/><div className="cover-tint"/><div className="cover-title"><h1><img src={ART.light} alt="Always Blossom"/></h1><div>FLORAL ATELIER</div></div>
   <button className="enter" onClick={()=>enter(true)}>Enter the atelier <span>↗</span></button>
 </main>:<main className={'studio stage-'+stage+(open&&stage==='choose'?' drawer-open':'')}>
  <header><div className="brand"><img src={ART.light} alt="Always Blossom"/><span>Floral atelier</span></div>
   <nav aria-label="Order progress">{['Choose','Reveal','Gather'].map((s,i)=><span key={s} aria-current={i===Math.min(step,2)?'step':undefined} className={(i===Math.min(step,2)?'current':i<step?'past':'')}>{i===0&&step>0?<button onClick={edit} aria-label="Return to your selection">Choose</button>:s}</span>)}</nav>
   <div className="right-head"><small>ORDER 0086</small><button aria-label={sound?'Mute sound':'Enable sound'} aria-pressed={sound} onClick={()=>{ev.sound=!sound;setSound(!sound);playSound('read')}}>{sound?'Sound on':'Sound off'}</button></div>
  </header>
  <div className="desk"><section className="stage-area">
    <div className={'gift '+(editNote?'editing':'')}><button className="note-toggle" onClick={()=>setEditNote(!editNote)}>Gift note {editNote?'−':'+'}</button>
    <div className="gift-body">{stage==='choose'?<><h2>Gift note</h2><label>Recipient<input aria-label="Recipient" maxLength="22" value={name} onChange={e=>setName(e.target.value)} placeholder="For you"/></label><label>Your message<input aria-label="Your message" maxLength="44" value={note} onChange={e=>setNote(e.target.value)} placeholder="Just because."/></label></>:<><h2>{step<3?'For '+(name||'you'):'Ready for you'}</h2><p>{note}</p></>}</div></div>
    <div className="viewport" ref={host} tabIndex="0" aria-label={stage==='scan'?'Printing your eight stems in order':'Floral atelier. Use the arrow keys to rotate a specimen or finished bouquet.'} onKeyDown={e=>{const st=engine.current;if(st&&(st.preview||step>=3)&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();st.angle+=e.key==='ArrowRight'?.18:-.18}}}/>
    {err&&<div className="notice">{err}</div>}
    {stage==='choose'&&detail!==null&&<div className="spec-info"><small>SPECIMEN {pad(detail+1)}</small><h2>{catalog[detail].name}</h2><div className="swatches">{catalog[detail].colors.map((color,v)=><button key={v} className={(shades[detail]||0)===v?'selected':''} aria-label={catalog[detail].shades[v]} style={{'--sw':color}} onClick={()=>chooseShade(detail,v)}/>)}<span>{catalog[detail].shades[shades[detail]||0]}</span></div></div>}
    {(detail!==null||step>0)&&<button className="back-flowers" onClick={detail!==null?showFlowers:edit}><span aria-hidden="true">←</span> Back to flowers</button>}
    {stage==='choose'&&detail!==null&&<button className="specimen-distance" onClick={()=>{engine.current.frameSpecimen(!closeView);setCloseView(!closeView)}}>{closeView?'View whole stem':'View flower head'}</button>}
    <div className="stage-foot">
      {stage==='choose'&&detail!==null?<><span>Drag to turn the stem</span><button className="primary" onClick={()=>{add(detail);showFlowers()}}><AddMark/> Add to receipt</button></>:stage==='choose'?<span className="serif-foot">Every bouquet holds eight stems.</span>:stage==='scan'?<span className="serif-foot">Printing your stems…</span>:stage==='gather'?<span className="serif-foot">Hand-tying your bouquet…</span>:<><span>↔ &nbsp; Drag to rotate</span><div className="finish-actions"><button className="primary" onClick={fresh}>Choose new flowers</button><button onClick={()=>engine.current.save()}>Save bouquet</button><button className="replay" onClick={start}>Replay wrap</button></div></>}
    </div>
    {stage==='choose'&&!open&&detail===null&&<button className="open-bar" onClick={()=>drawer(true)}>Choose flowers <AddMark/></button>}
    {stage!=='choose'&&<div className="tally">{pad(count)} / 08</div>}
   </section>
   {stage==='choose'&&open&&<aside aria-label="The flower bar"><div className="bar-heading"><h2 ref={barTitle} tabIndex="-1">{tab==='order'?'Your stems':'The flower bar'}</h2><button title="Collapse flower bar" aria-label="Collapse flower bar" onClick={()=>drawer(false)}>⌄</button></div>
    {tab==='flowers'&&order.length===0?<div className="first-stem-guide"><AddMark/><p>Choose <strong>Add to receipt</strong> beneath a flower.<small>Your receipt prints after eight stems.</small></p></div>:<p className="instructions">{tab==='sets'?'Choose a set to make an eight-stem bouquet.':tab==='order'?(order.length?'Remove a stem to choose its replacement.':'Your chosen stems will appear here.'):'Tap a flower to explore it in 3D.'}</p>}
    <div className="bar-nav"><div>{['flowers','sets','order'].map(v=><button key={v} aria-pressed={tab===v} onClick={()=>setTab(v)}>{v==='order'?'My stems':v==='sets'?'Sets':'Flowers'}</button>)}</div><small>{tab==='flowers'?'24 varieties':tab==='sets'?'4 bouquets':order.length+' / 8'}</small></div>
    <div className="scroll" key={tab}>{tab==='flowers'?<><input className="search" aria-label="Find a flower" placeholder="Find a flower or shade" value={query} onChange={e=>search(e.target.value)}/>
    <div className="flower-grid">{shown.map(i=>{const v=shades[i]||0;return <article className={'card '+(i===detail?'viewing':'')} key={i}><button className="specimen" onClick={()=>inspectFlower(i)} aria-label={'Inspect '+catalog[i].name+' in 3D'}><small>№ {pad(i+1)}</small><img src={window.flowerWholeThumb(i,v)} alt=""/><em aria-hidden="true">↻</em></button>
    <div className="card-shades">{catalog[i].colors.map((col,k)=><button key={k} className={k===v?'chosen':''} onClick={()=>chooseShade(i,k)} style={{'--sw':col}} aria-label={catalog[i].name+', '+catalog[i].shades[k]} />)}</div>
    <button className={'add receipt-add'+(!order.length&&i===shown[0]?' first-choice':'')} onClick={()=>add(i)} aria-label={'Add '+catalog[i].name+' to receipt'}>
      <span className="stem-label">{catalog[i].name}</span>
      <span className="receipt-action"><AddMark added={!!toast&&justAdded?.i===i&&justAdded?.v===v}/>{toast&&justAdded?.i===i&&justAdded?.v===v?'Added to receipt':'Add to receipt'}</span>
    </button></article>})}</div>{!shown.length&&<p>No matching flowers.</p>}</>:tab==='sets'?<div className="sets">{sets.map(setCard)}</div>:<div className="order-list">{order.length===0?<button className="primary" onClick={showFlowers}>Choose flowers</button>:order.map((o,i)=><div key={i}><img src={flowerThumb(o.i,o.v)} alt=""/><span>{catalog[o.i].name}<small>{catalog[o.i].shades[o.v]}</small></span><button className="remove-stem" aria-label={'Remove stem '+(i+1)} onClick={()=>removeStem(i)}>Remove</button></div>)}</div>}</div>
    {tab==='flowers'&&!query&&<div className="quicksets"><h3>Start with a set</h3><div>{sets.map(setCard)}</div></div>}
    <footer><div><strong>{order.length} / 8 stems</strong><span className="dots">{Array.from({length:8},(_,i)=><i key={i} className={i<order.length?'on':''}/>)}</span></div>{missing===0?<><button className="text-btn" onClick={fresh}>Start fresh</button><button className="primary" onClick={start} disabled={!!err}>Wrap bouquet →</button></>:<small className="auto-note">{missing===8?'Choose eight stems to begin':missing===1?'One more stem to print':'Choose '+missing+' more stems'}</small>}</footer>
   </aside>}</div>{toast&&<div role="status" className="toast">{toast}</div>}
 </main>}</>
}
createRoot(document.getElementById('root')).render(<App/>)
