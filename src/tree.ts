import {cycles,elements,normalize} from './model.ts'
import type {Graph} from './engine.ts'
import type {Pattern} from './model.ts'
import {esc,inks} from './graph.ts'

export function entries(p?:Pattern){
 if(!p)return []
 return p.passages?.length?p.passages:[{label:'目录引文',symptoms:p.symptoms,pulse:p.pulse}]
}
// 多个关键词必须在同一段中出现，不在互相独立的条文之间拼接方证。
export function passageMatch(p:Pattern|undefined,words:string[],general:string,needPulse=false){
 const terms=normalize([...(p?.symptoms||[]),...(p?.pulse||[])].join('|'))
 const extra=words.filter(w=>!general.includes(w)||terms.includes(w))
 if(!needPulse&&!extra.length)return true
 return entries(p).some(part=>{
   const text=normalize([...part.symptoms,...part.pulse].join('|'))
   return (!needPulse||part.pulse.length>0)&&extra.every(w=>text.includes(w))
 })
}
export function groups(g:Graph,names:string[]){
 return [...elements,'未定'].map(e=>({element:e,names:names.filter(n=>{
   const o=g.ontology.get(n)!
   return e==='未定'?!o.primary.length:o.primary.includes(e)
 })}))
}
export function treeIndex(g:Graph,ids:string[],center:string,open:string,limited:boolean){
 const names=ids.filter(n=>g.byName.has(n)),fs=ids.filter(id=>g.byId.has(id))
 const row=(n:string)=>{
   const h=g.byName.get(n),f=g.byId.get(n)
   return `<button class="twig" data-act="pick" data-val="${esc(n)}" aria-current="${center===n}"><span>${esc(f?.name||n)}</span><small>${esc(f?.book||h?.qi)}${h&&g.ontology.get(n)!.primary.length>1?' · 并列':''}</small></button>`
 }
 const branch=(e:string,ns:string[],color:string)=>`<div class="limb" style="--t:${color}"><button class="fork" data-act="treeGroup" data-val="${e}" aria-expanded="${open===e}" ${!ns.length?'disabled':''}><b>${e}</b><span>${e==='方'?'方剂':e==='未定'?'资料待核':e+'行'}</span><small>${ns.length}</small><i></i></button>${open===e?'<div class="twigs">'+ns.map(row).join('')+'</div>':''}</div>`
 return `<div class="sideTitle">${limited?'检索结果':'五行分类'}<button class="mini" data-act="${limited?'reset':'treeGroup'}" data-val="">${limited?'清除':'收起'}</button></div>
 <div class="directory">${limited&&fs.length?branch('方',fs,'#29665d'):''}${groups(g,names).map(x=>branch(x.element,x.names,inks[x.element])).join('')}</div>
 <div class="tree-note">${names.length} 条药名索引 · 按主属归类<br>同分并列的药材列入多个分支。<br><button data-act="standards">饮片标准索引 ↗</button></div>`
}

export type Leaf={text:string;sub?:string;act?:string;val?:string;warning?:boolean}
export type Branch={label:string;color:string;items:Leaf[];limit:number;note:string}
export function branches(g:Graph,c:string):Branch[]{
 const f=g.byId.get(c)
 if(f){
   const p=g.patterns.get(c)
   const parts=entries(p)
   const terms=(k:'symptoms'|'pulse')=>parts.flatMap(t=>t[k].map(text=>({text,sub:parts.length>1?t.label:'',act:'passages'})))
   return [
     {label:'典籍出处',color:'#846437',items:[{text:'《'+f.book+'》',sub:f.chapter==='待核实'?'篇目待核':f.chapter,act:'passages'}],limit:1,note:f.locator},
     {label:'方药组成',color:'#317866',items:f.members.map(m=>({text:m.herb,sub:m.kind!=='原方'?m.kind:m.role==='待核实'?'':m.role,act:'pick',val:m.herb})),limit:3,note:'按目录标注组成，古名、辅料及或用项以原文为准。'},
     {label:'证候摘词',color:'#496d86',items:terms('symptoms'),limit:3,note:'保留条文分组，点开核对上下文。'},
     {label:'脉象摘词',color:'#925448',items:terms('pulse'),limit:2,note:'仅列目录引文中摘出的脉象，不据方名补推。'}
   ]
 }
 const d=g.ontology.get(c)!
 const records=(g.adj.get(c)||[]).map(e=>{
   const text=e.source_herb===c?e.target_herb:e.source_herb
   return {text,sub:e.relation_type,act:'rel',val:String(g.edges.indexOf(e)),warning:g.isDenied(c,text)}
 }).sort((a,b)=>Number(b.warning)-Number(a.warning)||Number(a.sub==='毒性叠加')-Number(b.sub==='毒性叠加'))
 const rules=d.primary.length===1?cycles.filter(x=>x.includes(d.main)).map(text=>({text,sub:'理论',act:'cycle',val:text})):[]
 const formulas=(g.exact.get(c)||[]).slice().sort((a,b)=>a.members.length-b.members.length)
 return [
  {label:'五行生克',color:'#9b7024',items:rules,limit:4,note:'仅比较主属唯一的药材。五行生克是推导关系，不能说明药效或禁忌。'},
  {label:'配伍记录',color:records.some(x=>x.warning)?'#ab4536':'#44725c',items:records,limit:2,note:'按风险优先显示，含项目保守排除规则。点药名查依据。未收录不代表可以合用。'},
  {label:'同方共现',color:'#4a718c',items:g.occurrences(c).map(({peer,forms})=>({text:peer,sub:forms.length+' 首',act:'co',val:peer,warning:g.isDenied(c,peer)})),limit:2,note:'统计每首方的同名组成项，含辅料及或用项。同方出现不能证明协同或安全。'},
  {label:'经典方剂',color:'#256b5d',items:formulas.map(x=>({text:x.name,sub:x.members.length+' 项',act:'pick',val:x.id})),limit:3,note:'按组成项数量排序。点击方剂查看典籍、原方药名、证候和脉象。'}
 ]
}
export function leaf(x:Leaf){
 return `<button class="bud${x.warning?' risk':''}" data-act="${x.act}" data-val="${esc(x.val)}" title="${esc(x.text+' '+(x.sub||''))}"><span>${esc(x.text)}</span>${x.warning?'<em>拦截</em>':''}${x.sub?'<small>'+esc(x.sub)+'</small>':''}</button>`
}
export function treeScene(g:Graph,c:string,trail:string[],folded:Set<number>){
 const f=g.byId.get(c),h=g.byName.get(c),d=g.ontology.get(c)
 const name=f?.name||c
 const path=trail.slice(-2).map((id,i,a)=>`<button data-act="treeBack" data-val="${a.length-i}">${esc(g.byId.get(id)?.name||id)}</button>›`).join('')
 const sub=h?d!.primary.join('、')||'未定':'方剂'
 const info=h?[h.qi,...h.flavor].join(' · '):'原方组成 '+f!.members.length+' 项'
 const rows=branches(g,c).map((b,i)=>{
   const fold=folded.has(i),size=b.items.length
   return `<section class="bough" style="--t:${b.color}">
    <div class="bname"><button data-act="branch" data-val="${i}" title="查看${b.label}全部记录">${b.label}<small>${size}</small></button>
    <button class="fold" data-act="fold" data-val="${i}" aria-label="${fold?'展开':'收起'}${b.label}" aria-expanded="${!fold}">${fold?'+':'−'}</button></div>
    <div class="buds${!f&&!i?' directions':''}">${fold?'':(b.items.slice(0,b.limit).map(leaf).join('')||'<small class="blankBud">'+(!f&&!i?'主属未定或并列，不作推导':f?'本条未摘录，查原文':'本库暂无记录')+'</small>')+
     (size>b.limit?`<button class="seeAll" data-act="branch" data-val="${i}">全部 ${size} 项　›</button>`:'')}</div></section>`
 }).join('')
 return `<div class="treebar"><div class="crumb">${path||'<span>'+esc(f?'经典方库':sub+' · 主属')+'</span>›'}<strong>${esc(name)}</strong></div>
 <button class="jump" data-act="network">关联图谱 ↗</button></div>
 <div class="scrollTree"><div class="canopy">
 <svg class="paths" aria-hidden="true"></svg>
 <div class="trunk"><button class="heart" data-act="rootDetails"><span>${f?'经典方':'药材'}</span><b class="${name.length>4?'long':''}">${esc(name)}</b><small>${esc(info)}</small></button>
 ${h?'<span class="rootChannels">'+esc(h.channels.map(k=>k+'经').join(' · ')||'归经待核')+'</span>':''}</div>
 <div class="crown">${rows}</div></div></div>
 <div class="treeFoot">${f?'证候与脉象按原文分条摘录，不跨条合并。':'五行生克为理论映射。同方出现不代表可合用。'}<button data-act="${f?'passages':'help'}">${f?'按条核对':'查看说明'} ↗</button></div>`
}
// 从实际排版后的节点测量连接点，避免缩放、长药名和小屏换行造成偏移。
export function connect(root:HTMLElement){
 const tree=root.querySelector<HTMLElement>('.canopy')
 if(!tree)return
 const svg=tree.querySelector('svg')!,rect=tree.getBoundingClientRect()
 const center=tree.querySelector('.heart')!.getBoundingClientRect()
 const mobile=tree.clientWidth<515
 const paths:string[]=[]
 function edge(x:number,y:number,u:number,v:number,color:string,heavy=false){
   const m=x+(u-x)*.49
   paths.push(`<path d="M${x},${y} C${m},${y} ${m},${v} ${u},${v}" stroke="${color}" stroke-width="${heavy ? 1.8 : 1.15}" opacity="${heavy ? 0.79 : 0.6}"/>`)
 }
 for(const b of tree.querySelectorAll<HTMLElement>('.bough')){
   const box=b.querySelector('.bname')!.getBoundingClientRect(),col=b.style.getPropertyValue('--t')
   const y=box.top+box.height/2
   if(!mobile)edge(center.right-10,center.top+center.height/2,box.left+2,y,col,true)
   else paths.push(`<path d="M${center.left} ${center.top+center.height/2} H${rect.left+14} V${y-9} Q${rect.left+14} ${y} ${rect.left+23} ${y} H${box.left+1}" stroke="${col}"/>`)
   for(const el of b.querySelectorAll('.bud,.blankBud')){
     const r=el.getBoundingClientRect()
     edge(box.right-1,y,r.left+2,r.top+r.height/2,col)
   }
 }
 svg.innerHTML=`<g fill="none" transform="translate(${-rect.left} ${-rect.top})">${paths.join('')}</g>`
}
