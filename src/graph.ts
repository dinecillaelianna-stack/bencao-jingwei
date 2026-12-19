import {elements,pairKey,pairsOf} from './model.ts'
import type {Edge,Formula,Idea} from './model.ts'
import type {Graph} from './engine.ts'

export const esc=(v:unknown)=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]!))
export const inks:Record<string,string>={木:'#397b5e',火:'#b84c35',土:'#a87726',金:'#626c83',水:'#376c90',未定:'#83847b'}
export const colors:Record<string,string>={禁忌:'#bb3e2e',慎用:'#cc731e',协同:'#198365',制衡:'#9a7d44',五行相生:'#508397',五行相克:'#91632e',组成:'#638c90',猜想:'#9250aa',归属:'#aaa598',溯源:'#4b7161'}
type Node={id:string;x:number;y:number;size:number;label:string;kind:string;ink:string;tag:string}
export type Stroke={a:string;b:string;type:string;title:string;info?:Edge;formula?:Formula;idea?:Idea;annotation?:string}
export type Options={center:string;layers:boolean[];relation:string;matches:Set<string>|null;ideas:Idea[];page:number;compact?:boolean}

export function layout(g:Graph,opt:Options){
 const {center:c,layers:[base,net,books,guess],matches,relation,ideas}=opt
 const G=g.byId.get(c), root=G?.name||c, narrow=opt.compact===true
 const nodes=new Map<string,Node>(),lines:Stroke[]=[]
 let total=1,pageSize=1
 const polar=(i:number,n:number,w:number,h:number,off=0)=>[Math.sin((i+off)*2*Math.PI/n)*w,-Math.cos((i+off)*2*Math.PI/n)*h] as const
 const node=(id:string,x:number,y:number,size=32,label='',kind='',ink='',tag='')=>{
   const form=g.byId.get(id)
   nodes.set(id,{id,x,y,size,label:label||form?.name||id,kind:kind||(form?'form':'herb'),ink:ink||(form?'#255f53':base?inks[g.ontology.get(id)?.main||'未定']:'#497163'),tag})
 }
 function add(l:Stroke){if(!nodes.has(l.a)||!nodes.has(l.b)||l.a===l.b)return
   if(!lines.some(s=>pairKey(l.a,l.b)===pairKey(s.a,s.b)&&s.type===l.type))lines.push(l)}
 function page<T>(all:T[],take:number){
   total=all.length;pageSize=take
   const start=(opt.page%Math.max(1,Math.ceil(all.length/take)))*take
   return all.slice(start,start+take)
 }
 const priority=(s:string)=>s==='禁忌'?0:s==='慎用'?1:s==='协同'?2:3
 function pair(a:string,b:string,withTheory=true){
   const list=g.pairEdges(a,b)
   const valid=(e:Edge)=>!relation||e.relation_type===relation||e.severity===relation
   // 同时有正向记录和风险记录时优先画出风险。详情面板保留全部关系。
   return list.filter(valid).sort((x,y)=>priority(x.severity)-priority(y.severity))[0]||(withTheory?g.theory(a,b).find(valid):undefined)
 }
 const edge=(p:Edge)=>add({a:p.source_herb,b:p.target_herb,type:p.relation_type.startsWith('五行')?p.relation_type:p.severity,title:p.relation_type,info:p})
 const book=(f:Formula,n:string)=>add({a:f.id,b:n,type:'组成',title:f.name+' · '+n,formula:f})
 function group(){
   // Five petals; every visible assignment can be inspected separately.
   const offsets=[[0,-187],[234,-59],[145,154],[-145,154],[-234,-59]]
   const labels=['木','火','土','金','水']
   const leads=['当归','黄连','黄芪','桔梗','熟地黄','甘草','茯苓','白术','人参','桂枝','柴胡','麦冬','山药','薄荷','知母','五味子','生姜']
   const all=Array.from(new Set([c,...leads,...g.byName.keys()])).filter(n=>g.byName.has(n)&&(!matches||matches.has(n)))
   const buckets=labels.map(l=>all.filter(n=>g.ontology.get(n)?.main===l))
   total=Math.max(...buckets.map(b=>b.length));pageSize=6
   labels.forEach((k,i)=>{
     const id='el-'+k,[cx,cy]=offsets[i]
     node(id,cx,cy,32,k,'element',inks[k],String(buckets[i].length))
     const sub=buckets[i].slice(6*opt.page,6*opt.page+6)
     sub.forEach((n,j)=>{
       const [x,y]=polar(j,6,90,78,0.5)
       node(n,cx+x,cy+y,26)
       add({a:id,b:n,type:'归属',title:k+' · '+n,annotation:g.ontology.get(n)!.trace})
     })
   })
   if(c&&g.ontology.get(c)?.main==='未定'&&(!matches||matches.has(c)))node(c,0,0,34)
 }
 if(base&&!net&&!books&&!guess&&!G&&!relation)group()
 else if(G){
   node(c,0,0,49)
   const sub=page(G.members,narrow?10:18)
   sub.forEach((m,i)=>{
     const [x,y]=polar(i,sub.length,narrow?174:sub.length>9?302:246,narrow?228:sub.length>9?241:198,0.5)
     node(m.herb,x,y,sub.length>13?27:34,'','','',m.role==='待核实'?'':m.role)
     book(G,m.herb)
   })
   if(books){
     node('ref-'+c,0,-91,22,'《'+G.book+'》','ref')
     add({a:c,b:'ref-'+c,type:'溯源',title:G.locator,formula:G})
   }
   if(net)for(const [a,b] of pairsOf(sub)){const p=pair(a.herb,b.herb,!!relation);if(p)edge(p)}
 }else{
   const fx=g.exact.get(c)||[],near=g.adj.get(c)||[]
   node(c,0,0,49)
   const them=relation||(!books&&!guess)
   const others=new Set<string>()
   const candidates=near.filter(e=>!relation||relation===e.severity||relation===e.relation_type).sort((u,v)=>priority(u.severity)-priority(v.severity)||Number(u.relation_type==='毒性叠加')-Number(v.relation_type==='毒性叠加'))
   if(net){
     const peer=(e:Edge)=>e.source_herb===c?e.target_herb:e.source_herb
     // 同时有协同与禁配的邻点应在首页可见，避免风险边被大量展开边挤到后页。
     for(const e of candidates)if(e.severity==='协同'&&g.isDenied(c,peer(e)))others.add(peer(e))
     for(const e of candidates)others.add(peer(e))
   }
   if(net&&them)for(const h of g.data.herbs)if(h.name!==c&&pair(c,h.name))others.add(h.name)
   const formList=books?fx.filter(f=>!matches||matches.has(f.id)||f.members.some(m=>matches.has(m.herb))):[]
   const forms=books&&!net&&!guess?page(formList,narrow?4:10):formList.slice().sort((x,y)=>x.members.length-y.members.length).slice(0,narrow?3:guess?3:6)
   const selectedIdeas=guess?ideas.slice(0,1):[]
   const picks=new Set<string>()
   selectedIdeas.forEach(t=>t.names.forEach(n=>{if(n!==c)picks.add(n)}))
   if(!them&&net&&!matches)Array.from(others).slice(0,5).forEach(n=>picks.add(n))
   const weights=new Map<string,number>()
   for(const f of forms)for(const m of f.members)if(m.herb!==c)weights.set(m.herb,(weights.get(m.herb)??0)+1)
   const allowed=(n:string)=>!matches||matches.has(n)
   if(!them)for(const [n] of Array.from(weights).sort((a,b)=>b[1]-a[1]))if(allowed(n))picks.add(n)
   const peers=Array.from(others).filter(allowed)
   if(net&&them)page(peers,narrow?10:18).forEach(n=>picks.add(n))
   else if(net)peers.forEach(n=>picks.add(n))
   if(books&&!net&&!guess&&forms.length>7)picks.clear()
   if(matches||(!picks.size&&!forms.length&&net&&!relation)){
     const extra=[...(matches||g.byName.keys())].filter(n=>n!==c&&!picks.has(n)&&!forms.some(f=>f.id===n))
     if(matches&&!relation)page(extra,narrow?6:12).forEach(n=>picks.add(n))
     else if(!matches&&net&&!picks.size)for(const n of extra){if(pair(c,n)){picks.add(n);if(picks.size>=10)break}}
   }
   const ns=Array.from(picks).slice(0,narrow?(forms.length?6:10):forms.length?12:18)
   // Stagger the second ring between the formula cards.
   const inner=narrow?ns:ns.slice(0,ns.length>10?8:(ns.length>7?7:ns.length))
   const outer=ns.slice(inner.length)
   const ring=Math.max(forms.length,outer.length,1)
   forms.forEach((f,i)=>{
     const [x,y]=narrow?([([0,-83,83,-90][i]),([-248,235,235,-210][i])] as const):polar(i,Math.max(forms.length,1),forms.length<=6?305:303,257,forms.length%2===0&&forms.length>6?.5:0)
     node(f.id,x,y,26);book(f,c)
   })
   ns.forEach((n,i)=>{
     const isOuter=i>=inner.length
     const [x,y]=isOuter?polar(i-inner.length,ring,315,243,.5):narrow?polar(i,inner.length,154,forms.length?156:215,.5):polar(i,inner.length,forms.length||outer.length?163:245,forms.length||outer.length?140:205,.23)
     node(n,x,y,isOuter?27:34)
     if(!g.byName.has(n))return
     const p=net?pair(c,n,!!them||!forms.length):undefined
     if(p)edge(p)
     for(const f of forms)if(f.members.some(m=>m.herb===n))book(f,n)
   })
   if(guess)for(const idea of selectedIdeas)for(const [a,b] of pairsOf(idea.names))add({a,b,type:'猜想',title:'未验证理论猜想',idea})
 }
 return {nodes,lines,pages:Math.max(1,Math.ceil(total/pageSize))}
}

export function scene(model:ReturnType<typeof layout>,opt:Options,active:number){
 const {nodes,lines}=model
 const root=opt.center
 const bg=opt.layers[0]&&!opt.layers.slice(1).some(Boolean)?'':`<g class="orbits"><ellipse rx="163" ry="140"/><ellipse rx="313" ry="254"/><path d="M-335 0H335M0-271V271"/></g>`
 const wires=lines.map((l,i)=>{
   const a=nodes.get(l.a)!,b=nodes.get(l.b)!,dx=b.x-a.x,dy=b.y-a.y
   const mx=(a.x+b.x)/2-dy*.08,my=(a.y+b.y)/2+dx*.08
   const d=`M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`
   const emphasis=['禁忌','猜想','协同'].includes(l.type)
   return `<g tabindex="0" role="button" aria-label="${esc(a.label+' '+l.title+' '+b.label)}" class="wire ${emphasis?'strong':''} ${active===i?'active':''}" data-line="${i}" style="color:${colors[l.type]}"><title>${esc(a.label+' · '+l.title+' · '+b.label)}</title><path class="line" d="${d}" ${l.type==='猜想'?'stroke-dasharray="7 5"':''}/><path d="${d}" class="hit"/></g>`
 }).join('')
 const dots=Array.from(nodes.values()).map(n=>{
   const {id,x,y,size:r,kind,label,ink,tag}=n,main=root===id
   const s=main?23:r>=32?17:15
   const fs=Math.min(s,Math.floor((2*r-6)/label.length))
   const cut=label.length>=4&&kind==='herb',mid=Math.ceil(label.length/2)
   const ttl=esc(label)
   const wide=Math.max(98,Math.min(kind==='ref'?230:main?202:161,label.length*(main?19:15)+38))
   const form=kind==='ref'||kind==='form'
   const cls=main?'anchor':kind==='element'?'el':''
   return `<g class="node ${cls} ${kind} ${opt.matches?.has(id)?'match':''}" role="button" tabindex="0" aria-label="${ttl}" data-node="${esc(id)}" style="color:${ink}" transform="translate(${x} ${y})"><title>${ttl}</title>${form?
     `<rect class="surface" x="${-wide/2}" y="${main?-26:-17}" width="${wide}" height="${main?52:34}" rx="${main?12:6}"/><path class="book-icon" transform="translate(${-wide/2+11} -6)" d="M1 1H11V13H1ZM4 1V13M0 4H2M0 9H2"/><text x="8" y="1" font-size="${Math.min(main?19:14,(wide-31)/label.length)}">${ttl}</text>`:
     `${main||kind==='element'?`<circle r="${r+11}" class="aura"/><circle r="${r+5}" fill="none" stroke="currentColor" stroke-opacity=".65"/>`:''}<circle r="${r}" class="surface"/><circle r="${r-4}" class="inset"/>
     ${cut?`<text y="-7" font-size="${Math.min(14,fs*1.7)}">${esc(label.slice(0,mid))}</text><text y="9" font-size="${Math.min(14,fs*1.7)}">${esc(label.slice(mid))}</text>`:`<text font-size="${fs}" y="1">${ttl}</text>`}
     ${tag?`<circle cx="${r*.73}" cy="${-r*.74}" r="12" class="tag"/><text font-size="11" x="${r*.73}" y="${1-r*.74}" class="role">${esc(tag)}</text>`:''}`}
   </g>`
 }).join('')
 return bg+wires+dots
}
