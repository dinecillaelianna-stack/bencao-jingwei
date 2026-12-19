import {treeIndex,entries,branches,leaf,treeScene,connect,passageMatch} from './tree.ts'
import {derive,elements,flavors,organs,notice,normalize} from './model.ts'
import type {Data,Formula,Herb,Edge,Idea} from './model.ts'
import {createGraph} from './engine.ts'
import {esc,layout,scene,colors,inks} from './graph.ts'
import type {Options,Stroke} from './graph.ts'
const $=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!
const data:Data=JSON.parse($('#data').textContent!)
const g=createGraph(data)
const iconPaths:Record<string,string>={
 tree:'M4 5H8V10H4ZM16 3H21V8H16ZM16 16H21V21H16ZM8 7H12V5.5H16M12 7V18.5H16',
 map:'M5 6L12 12L19 5M12 12L6 19M12 12L19 18 M3 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M17 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M4 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M17 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 leaf:'M4 20Q6 12 17 7M6 16C0 7 12 5 20 3C21 17 15 21 6 16Z',
 book:'M3 5Q8 3 12 6Q16 3 21 5V20Q16 18 12 21Q8 18 3 20ZM12 6V20',
 search:'M16 16L21 21M3 10.5a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0-15 0',
 help:'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 11V17M12 7V7.5',
 layers:'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17',
 filter:'M3 6H9M13 6H21M3 17H13M17 17H21M9 3V9H13V3ZM13 14V20H17V14Z',
 pair:'M6 4L18 20M6 20L18 4M3 4H8M16 4H21M3 20H8M16 20H21',
 idea:'M11 3L13 10L20 12L13 14L11 21L9 14L2 12L9 10ZM19 2V7M16.5 4.5H22',
 reset:'M3 5V11H9M4 10A8.5 8.5 0 1 1 6 18',
 plus:'M12 5V19M5 12H19',minus:'M5 12H19',close:'M6 6L18 18M18 6L6 18',
 fit:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M9 9H15V15H9Z',
 right:'M9 5L16 12L9 19',left:'M15 5L8 12L15 19',up:'M5 15L12 8L19 15',
 box:'M8 3H16M10 3V10L4 19Q3 21 6 21H18Q21 21 20 19L14 10V3M8 14H16',
 warn:'M12 2L21 6V11Q21 17 12 22Q3 17 3 11V6ZM12 8V12M12 16V16.5',
 info:'M5 3H19V21H5ZM8 8H16M8 12H16M8 16H13',link:'M13 4H20V11M20 4L10 14M9 5H4V20H19V15',
 list:'M7 6H21M7 12H21M7 18H21M3 6H3.2M3 12H3.2M3 18H3.2',check:'M4 12L10 18L20 6'
}
const icon=(n:string,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${iconPaths[n]}"/></svg>`
const attrs=(act:string,value='')=>`data-act="${act}" data-val="${esc(value)}"`
const btn=(act:string,label:string,val='',cl='',hint='')=>`<button type="button" class="${cl}" ${attrs(act,val)} ${hint?'title="'+esc(hint)+'" aria-label="'+esc(hint)+'"':''}>${label}</button>`
const ext=(url:string,t:string)=>`<a rel="noreferrer" target="_blank" href="${esc(url)}">${esc(t)} ${icon('link',14)}</a>`
const tag=(s:string,col='#42635b')=>`<span class="chip" style="color:${col}">${esc(s)}</span>`
const label=(id:string)=>g.byId.get(id)?.name||id
const short=(n:string)=>n.length>20?n.slice(0,20)+'…':n
const jump=(id:string,detail='')=>btn('pick',esc(label(id))+(detail?' <small>'+esc(detail)+'</small>':''),id,'jump')
const title=(s:string)=>'<h3>'+esc(s)+'</h3>'
const fact=(k:string,x:string)=>`<div class="fact"><i>${k}</i><div>${x||'待核实'}</div></div>`
const empty=(s:string)=>'<div class="empty">'+esc(s)+'</div>'
const dialog=$<HTMLDialogElement>('#modal')
const top=$('#top'),left=$('#left'),right=$('#right'),work=$('#workspace'),bottom=$('#bottom')
right.tabIndex=-1
const opts:Options={center:'黄芪',layers:[true,true,true,false],relation:'',matches:null,ideas:[],page:0}
let treeOpen='土',trail:string[]=[],folded=new Set<number>()
const treeObserver=new ResizeObserver(()=>connect(work))
let view='导图',q='',detail='药性',active=-1,selected:string[]=[],pregnancy=false,attempt=false
let filters:Record<string,string>={},drawer='',pageNo=0,zoom=1,panX=0,panY=0,timer=0,menuIndex=0
let model:ReturnType<typeof layout>,result:string[]=[]
const defaultTypes=['十八反','十九畏','毒性叠加','相须','相使','经典药对','寒热相制','升降相逆','燥润相抵','补泻相反','五行相克','五行相生']
const relTypes=[...new Set([...defaultTypes,...g.edges.map(e=>e.relation_type)])]
const layerLabels=['五行基底','配伍禁忌','经典方剂','未载猜想']
const allIds=[...g.byName.keys(),...g.byId.keys()]
const priorityNames=['黄芪','当归','白术','茯苓','甘草','人参','白芍','桂枝','川芎','黄连','半夏','附子','海藻','藜芦','五灵脂','生姜']
const rank=(id:string)=>priorityNames.includes(id)?priorityNames.indexOf(id):-1+100
const searchIndex=new Map(allIds.map(id=>{
 const f=g.byId.get(id),h=g.byName.get(id),d=g.ontology.get(id)
 const text=f?[f.name,f.book,f.chapter,f.locator,f.mechanism,f.effect,...f.members.flatMap(m=>[m.herb,m.original])]:
 [id,h?.title,h?.latin,g.profiles.get(id)?.origin,g.profiles.get(id)?.part,...h!.aliases,...h!.flavor,...h!.channels.map(n=>n+'经'),h?.nature,h?.action,h?.toxicity,d?.movement,...d!.primary,...d!.secondary,...(g.exact.get(id)||[]).flatMap(f=>[f.book,f.name]),...new Set(g.adj.get(id)?.flatMap(e=>[e.relation_type,e.severity]))]
 return [id,normalize(text.join('|'))]
}))
function theoryMatches(id:string,relation:string){
 if(!relation)return true
 if(defaultTypes.slice(6).includes(relation))return data.herbs.some(h=>h.name!==id&&g.theory(id,h.name).some(r=>r.relation_type===relation))
 return !!g.adj.get(id)?.some(e=>[e.severity,e.relation_type].includes(relation))
}
function refresh(){
 const term=normalize(q),words=q.trim().split(/\s+/).filter(Boolean).map(normalize)
 const searchRelation=relTypes.find(r=>term===r)
 const filt=Object.keys(filters).length||q.trim()
 result=allIds.filter(id=>{
   const f=g.byId.get(id)
   if(view==='药材'&&f||view==='方剂'&&!f)return false
   if(!searchRelation){
     const general=searchIndex.get(id)!
     if(f?!passageMatch(g.patterns.get(id),words,general,!!filters.pulse):!words.every(t=>general.includes(t)))return false
   }
   const rel=filters.relation||searchRelation||''
   if(filters.book&&f?.book!==filters.book)return false
   if(f)return !filters.element&&!filters.qi&&!filters.flavor&&!filters.channel&&!rel
   const h=g.byName.get(id)!,d=g.ontology.get(id)!
   return (!filters.element||d.primary.includes(filters.element))&&(!filters.qi||h.qi===filters.qi)&&(!filters.flavor||h.flavor.includes(filters.flavor))&&(!filters.channel||h.channels.includes(filters.channel))&&theoryMatches(id,rel)
 })
 const weight=(id:string)=>term&&[normalize(label(id)),...(g.byName.get(id)?.aliases??[]).map(normalize)].includes(term)?-1000:term&&normalize(label(id)).includes(term)?-500:term&&g.byId.get(id)?.book.includes(q)?-240:rank(id)
 result.sort((a,b)=>weight(a)-weight(b))
 opts.relation=filters.relation||searchRelation||''
 opts.matches=filt?new Set(result):null
 if(opts.relation&&view!=='导图'){opts.layers[1]=true;opts.layers[2]=false}
 if(opts.matches&&result.length&&(!result.includes(opts.center)||term&&weight(result[0])<weight(opts.center))){
   if(view==='导图')folded.clear()
   opts.center=result[0];detail=g.byId.has(opts.center)?'方解':'药性'
   if(g.byId.has(opts.center))opts.layers[2]=true
 }
}
function alertText(t:string){
 const el=$('#toast');el.textContent=t;el.classList.add('show')
 clearTimeout(timer);timer=window.setTimeout(()=>el.classList.remove('show'),3300)
}
function header(){
 top.innerHTML=`<div class="brand"><div class="stamp">本草<br>经纬</div><b>本草经纬</b></div><nav>${['导图','图谱','药材','方剂'].map((v,i)=>btn('view',icon(['tree','map','leaf','book'][i])+['五行导图','知识图谱','药材总录','经典方库'][i],v,v===view?'on':'')).join('')}</nav>
 <div class="search">${icon('search')}<input id="query" aria-label="搜索图谱" autocomplete="off" placeholder="搜索药名、方剂、证候或脉象…" value="${esc(q)}"><kbd id="key">/</kbd><div id="results" hidden></div></div>${btn('help',icon('help',20)+'<span>数据说明</span>','','plain','数据与推演说明')}`
}
function standardHits(){
 const text=normalize(q)
 return text?data.standards.filter(v=>[v.name,v.code].some(k=>normalize(k).includes(text))):[]
}
function suggestions(){
 const list=$('#results')
 if(!q.trim()){list.hidden=true;return}
 list.hidden=false
 const hits=standardHits()
 list.innerHTML=`<div class="subtle">${result.length} 个图谱匹配项${result.length||hits.length?' · 回车聚焦':''}</div>`+result.slice(0,8).map((id,i)=>btn('pick',icon(g.byId.has(id)?'book':'leaf',16)+esc(label(id))+'<small>'+esc(g.byId.get(id)?.book||short(g.byName.get(id)?.category||''))+'</small>',id,i===menuIndex?'opt sel':'opt')).join('')+(hits.length?btn('lookupStandard',icon('list',16)+'饮片标准 · '+hits.length+' 项','','opt'):'')+(!result.length&&!hits.length?empty('没有匹配项，试试清除筛选。'):'')
}
const hook=(s:string)=>'<small>'+esc(s)+'</small>'
function sidebar(){
 if(view==='导图'){
   left.innerHTML=treeIndex(g,result,opts.center,treeOpen,!!q.trim())
   const cur=left.querySelector<HTMLElement>('.twig[aria-current=true]')
   if(cur)cur.scrollIntoView({block:'nearest'})
   return
 }
 const count=data.herbs.filter(h=>h.no).length
 const block=(label:string,key:string,values:string[])=>`<div class="facet"><h4>${label}</h4><div class="chips">${values.map(v=>btn('filter',(key==='element'?`<i style="background:${inks[v]}"></i>`:'')+v,key+':'+v,filters[key]===v?'chosen':'')).join('')}</div></div>`
 const select=(key:string,caption:string,items:string[])=>`<label class="select">${caption}<select aria-label="${caption}" data-filter="${key}"><option value="">全部</option>${items.map(x=>`<option ${filters[key]===x?'selected':''}>${esc(x)}</option>`).join('')}</select></label>`
 left.innerHTML=`<div class="sideTitle">${icon('layers')}图层显示${btn('defaults','还原','','mini')}</div>
 ${layerLabels.map((v,i)=>`<div class="layer ${opts.layers[i]?'enabled':''}"><button ${attrs('toggle',String(i))} aria-pressed="${opts.layers[i]}">${icon(['leaf','pair','book','idea'][i])}${v}<span class="switch"></span></button>${btn('solo','单显',String(i),'solo','单独显示'+v)}</div>`).join('')}
 <div class="sideTitle separator">${icon('filter')}属性筛选${btn('reset','清空','','mini')}</div>
 ${view==='方剂'?select('book','出处典籍',[...new Set(data.formulas.map(f=>f.book))])+select('pulse','脉象',['有脉象摘词'])+'<p class="subtle">按原文检索，用空格组合关键词。不同条文不会合并检索。</p>':block('主五行','element',elements)+block('四气','qi','寒热温凉平'.split(''))+block('五味','flavor',flavors)+block('归经','channel',organs)+select('relation','关系类型',relTypes)}
 <div class="sideNote">${count} 个药典品名 · ${data.formulas.length} 首方<br>另有 ${data.herbs.length-count} 个古名与补充索引<br><button data-act="standards">饮片标准索引 ↗</button></div>`
}
function detailHeader(label:string){return `<div class="sideTitle">${icon('info')}${label}${btn('closeaside',icon('close'),'','mobile mini','收起面板')}</div>`}
function formDetails(f:Formula){
 return detailHeader('方剂详情')+`<div class="hero-title"><h1>${esc(f.name)}</h1>${tag('经典方')}</div>
 <p class="muted">《${esc(f.book)}》 · ${esc(f.chapter)}</p>
 ${patternDetails(f)}
 ${title('组成 · '+f.members.length+' 项')}<div class="members">${f.members.map(m=>btn('pick',esc(m.original)+(m.original!==m.herb?hook('→ '+m.herb):'')+hook(m.kind==='原方'?m.role:m.kind),m.herb)).join('')}</div>
 ${title('病机与功效 · 编注')}<p>${esc(f.mechanism)}<br>${esc(f.effect)}</p>
 ${title('出处溯源')}<p>${esc(f.locator)}<br>${esc(f.evidence_level)}<br>${ext(f.url,'查阅原文与组成')}</p>
 <p>${f.roleURL?ext(f.roleURL,'君臣佐使 · 现代方解'):'君臣佐使待核实'}</p>
 ${f.roleURL?'<p class="subtle">角色按现代方解标注，异本的归书与药名可能不同。</p>':''}
 <p class="subtle">古名对照用于索引，不能认定基原或炮制相同。制法另见与或用项计入保守查重。</p>`
}
function edgesList(n:string){
 const list=g.adj.get(n)??[]
 return title('已收录关系 · '+list.length)+(list.length?list.map(e=>{
   const o=e.source_herb===n?e.target_herb:e.source_herb
   return btn('rel',tag(e.relation_type,colors[e.severity])+esc(o)+icon('right',14),String(g.edges.indexOf(e)),'relrow')
 }).join(''):empty('未收录直接关系，不代表可以合用。'))
}
function herbDetails(h:Herb){
 const d=g.ontology.get(h.name)!,fs=g.exact.get(h.name)??[],near=g.adj.get(h.name)||[],t=inks[d.main]
 const computed= d.score.filter(p=>p.reasons.length)
 const units=computed.reduce((a,b)=>a+b.reasons.length,0)
 const caution=g.high.has(h.name)||g.preg.has(h.name)
 return detailHeader('药材详情')+`<div class="herbhead"><div class="hero-title"><h1>${esc(h.name)}</h1>${tag(d.primary.join('、')||'未定',t)}${h.no?tag('药典收载'):tag('补充索引','#8f5127')}</div>
 <small class="latin">${esc(h.latin||h.standard)}</small></div>
 <div class="tabs">${['药性','配伍','方剂'].map((s,i)=>btn('detail',s+(i?hook(String(i===1?near.length:fs.length)):''),s,detail===s?'on':'')).join('')}</div>
 ${detail==='配伍'?`<p>${esc(h.notes||'未见独立注意栏目，仍需核实。')}</p>`+btn('cycles','查看五行生克对照','','jump')+edgesList(h.name):detail==='方剂'?btn('coList','查看同方共现药材','','jump')+title('含此药名的方剂')+(fs.length?fs.map(f=>btn('pick',esc(f.name)+hook('《'+f.book+'》')+icon('right',14),f.id,'relrow')).join(''):empty('当前目录未命中同名组成。')):`
 ${fact('别名',esc(h.aliases.join('、')||'待核实'))}
 ${fact('性味',esc(h.nature.split(/[。；]/)[0]||h.qi))}
 ${fact('归经',h.channels.map(c=>tag(c+'经')).join(' ')||'待核实')}
 ${fact('升降',d.movement+(d.movement==='待核实'?'':hook(' 规则推导')))}
 ${fact('毒性',tag(h.toxicity,caution?'#b84c35':'#56685e')+(g.preg.has(h.name)?tag('妊娠'+g.preg.get(h.name),'#b84c35'):'')+(g.high.has(h.name)?tag('重点排除','#b84c35'):'') )}
 ${title('主功效 · '+short(h.category))}<p>${esc(h.action||'待核实')}</p>
 ${h.no&&(!h.action||!h.channels.length||!h.nature||h.name==='地黄')?'<p class="caution">'+(h.name==='地黄'?'原项区分鲜、生两种。此处功效仅摘首项，不代表所有饮片。':'转录字段不全，请按原条目复核。')+'</p>':''}
 ${h.notes?' <p class="caution">'+esc(h.notes)+'</p>':''}
 ${profileDetails(h)}
 ${title('五行归属 · 推导')}
 <div class="weights">${computed.map(p=>`<i style="flex:${p.reasons.length};background:${inks[p.element]}"></i>`).join('')}</div>
 <div class="ratios">${computed.map(p=>`<span style="color:${inks[p.element]}">${p.element} ${Math.round(p.reasons.length/units*100)}%</span>`).join('')}</div>
 <p class="muted">主属 ${d.primary.join('、')||'待核实'}　次属 ${d.secondary.join('、')||'无独立次位'}</p>
 <details><summary>查看推导依据</summary><p>${esc(d.trace)}。每种已映射的味和经各一票，按总票数归一化。${d.ignored.length?'未映射 '+esc(d.ignored.join('、'))+'。':''}主属并列时仅布局按木火土金水排序。升降依据功效关键词推导，${ext(data.sources.motion,'理论依据')}。</p></details>
 ${title('来源与证据')}<p class="muted">${esc(h.evidence_level)}<br>${esc(h.standard)}</p>${Object.values(data.rules.pregnant).some(ns=>ns.includes(h.name))?ext(data.sources.db+'#page=14','妊娠分级依据'):''}
 ${ext(h.source,h.no?'转录条目':'资料来源')} ${h.supplement?ext(h.supplement,'补录依据'):''} ${h.no?ext(data.sources.chp,'药典查询'):''}`}
 <div class="addbar">${btn('add',icon(selected.includes(h.name)?'check':'plus')+(selected.includes(h.name)?'已选中 · 移出沙盒':'加入配伍沙盒'),h.name,'primary wide')}</div>`
}


function showEdge(e:Edge){
 const audit=g.check([e.source_herb,e.target_herb])
 const related=audit.hits.filter(other=>other!==e)
 right.innerHTML=detailHeader('关系详情')+`<div class="hero-title">${tag(e.relation_type.startsWith('五行')?'理论映射':e.severity,colors[e.severity])}<h2>${esc(e.relation_type)}</h2></div>
 <p>${jump(e.source_herb)} — ${jump(e.target_herb)}</p>
 ${audit.blocked?'<p class="caution">命中风险拦截。其他关系记录不能解除禁配。</p>':''}
 ${audit.warnings.map(w=>'<p class="caution">'+esc(w)+'</p>').join('')}
 ${related.map(other=>btn('rel',tag(other.severity,colors[other.severity])+esc(other.relation_type)+icon('right',14),String(g.edges.indexOf(other)),'relrow')).join('')}
 ${title('关系解释')}<p>${esc(e.mechanism)}</p>
 ${[e.source_herb,e.target_herb].map(n=>{const h=g.byName.get(n)!;return title(n)+'<p>'+esc(h.nature||'性质待核实')+' '+esc(h.action)+'</p><p class="subtle">'+esc(g.ontology.get(n)?.trace)+'</p>'+ext(h.source,'查阅药材来源')}).join('')}
 ${title('依据')}${ext(e.citation,e.relation_type.startsWith('五行')?'五行理论参考':e.severity==='制衡'?'属性对照 · 见原始记录':'关系资料')}<p>${btn('setpair','送至沙盒检测',e.source_herb+'|'+e.target_herb,'primary wide')}</p>${btn('back','返回详情','','plain')}`
 right.scrollTop=0;panel('right')
}
function ideaBox(t:Idea,i:number,show=true){
 return `<article class="idea"><strong>${t.status}</strong><h3>${t.names.map(esc).join(' · ')}</h3>
 <b>${esc(t.complement)}</b><ol>${t.path.map(s=>'<li>'+esc(s)+'</li>').join('')}</ol>
 <p>${t.coverage}。${esc(t.risk)}</p>${show?btn('idea','在图中查看',String(i),'jump'):''}</article>`
}
function showLine(l:Stroke){
 if(l.info){showEdge(l.info);return}
 if(l.formula){
   const f=l.formula,m=f.members.find(x=>x.herb===l.b)
   right.innerHTML=detailHeader('方源关联')+title(l.title)+(m?`<p>${esc(m.original)} · ${esc(m.kind)} · ${m.role}</p>${jump(m.herb)}`:'')+jump(f.id)+title('典籍依据')+`<p>《${esc(f.book)}》 ${esc(f.chapter)}</p>${ext(f.url,f.locator)}`
 }else right.innerHTML=detailHeader(l.title)+(l.idea?ideaBox(l.idea,0,false)+`<p class="caution">${notice}</p>`:`<p>${esc(l.annotation)}</p>${jump(l.b)}`)
 right.scrollTop=0;panel('right')
}
function details(){
 const f=g.byId.get(opts.center)
 right.innerHTML=f?formDetails(f):herbDetails(g.byName.get(opts.center)!)
 right.scrollTop=0
}
function move(){
 const el=document.getElementById('pan')
 if(el)el.setAttribute('transform',`translate(${panX} ${panY}) scale(${zoom})`)
 const b=document.getElementById('percent');if(b)b.textContent=Math.round(zoom*100)+'%'
}
function resetPan(){panX=panY=0;zoom=1}
function canvas(){
 opts.compact=work.clientWidth<610&&!(opts.layers[0]&&!opts.layers.slice(1).some(Boolean))
 model=layout(g,opts)
 const root=g.byId.get(opts.center)
 const grouped=opts.layers[0]&&!opts.layers.slice(1).some(Boolean)&&!root
 const noMatch=!!opts.matches&&!result.length
 const legend=opts.layers[0]?elements.map(x=>`<span><i style="background:${inks[x]}"></i>${x}</span>`).join(''):''
 const kinds=[...new Set(model.lines.map(l=>l.type))].filter(x=>x!=='归属')
 const pages=model.pages
 work.innerHTML=`<div class="canvasHead"><div><strong>${grouped?'五行聚类':esc(label(opts.center))+' <em>/</em> '+(root?'方源图谱':'关联图谱')}</strong>${hook(opts.matches?result.length+' 个匹配项':model.nodes.size+' 个节点 · '+model.lines.length+' 条关系')}</div>
 <div class="actions">${opts.matches&&result.length>1?btn('matches','全部匹配','','square matches'):''}${pages>1?btn('prev',icon('left',15),'','square','上一组')+hook((opts.page%pages+1)+' / '+pages)+btn('next',icon('right',15),'','square','下一组'):''}${btn('center',icon('reset',17),'','square','恢复默认视图')}</div></div>
 <svg id="atlas" aria-label="药物关系网络，可拖动、缩放或选择节点" viewBox="${opts.compact?'-225 -300 450 600':'-390 -300 780 600'}"><g id="pan">${noMatch?'':scene(model,opts,active)}</g></svg>
 ${noMatch?'<div class="nomatch">当前条件下没有结果<br>'+btn('reset','清除筛选','','jump')+'</div>':''}
 ${opts.layers[3]?`<div class="hint violet">${btn('box',opts.ideas.length?'未验证理论猜想 · 点击查看推导':'选择 2–4 味进入猜想沙盒')}</div>`:!noMatch&&model.lines.length===0?'<div class="hint">该视角下没有已收录连线，可切换图层或筛选条件。</div>':''}
 <div class="legend">${legend}${kinds.map(k=>`<span><b style="color:${colors[k]};border-top-style:${k==='猜想'?'dashed':'solid'}"></b>${k==='组成'?'入方':k}</span>`).join('')}</div>
 <div class="zoom">${btn('minus',icon('minus'),'','','缩小')}<span id="percent"></span>${btn('plus',icon('plus'),'','','放大')}${btn('fit',icon('fit'),'','','适应画布')}</div>`
 move()
 const svg=document.querySelector<SVGSVGElement>('#atlas')!
 const coords=(e:MouseEvent)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM()!.inverse())
 svg.onwheel=e=>{
   e.preventDefault()
   const {x,y}=coords(e),z=Math.min(3.5,Math.max(.5,zoom*(e.deltaY>0?.9:1.1)))
   panX=x-(x-panX)*z/zoom;panY=y-(y-panY)*z/zoom;zoom=z;move()
 }
 let dragging=false,start:DOMPoint,ox=0,oy=0,dist=0
 svg.onpointerdown=e=>{if(e.button!==0)return;dragging=true;start=coords(e);ox=panX;oy=panY;dist=0}
 svg.onpointermove=e=>{
   if(!dragging)return
   const pt=coords(e),dx=pt.x-start.x,dy=pt.y-start.y
   dist=Math.max(dist,Math.abs(dx)+Math.abs(dy))
   if(dist>5){svg.setPointerCapture(e.pointerId);panX=ox+dx;panY=oy+dy;move()}
 }
 svg.onpointerup=svg.onpointercancel=()=>{dragging=false}
 svg.onpointerleave=()=>{if(dist<6)dragging=false}
 svg.addEventListener('click',e=>{if(dist>5){e.stopPropagation();dist=0}},true)
}
function catalog(){
 const n=24,total=Math.ceil(result.length/n)
 work.innerHTML=`<div class="catalog-head"><h2>${view==='药材'?'药材总录':'经典方库'}</h2>共 ${result.length} 条</div>
 <div class="catalog">${result.slice(pageNo*n,pageNo*n+n).map(id=>{
   const f=g.byId.get(id),h=g.byName.get(id),d=g.ontology.get(id)
   const body=f?tag(f.members.length+' 项')+`<b>${esc(f.name)}</b><p>《${esc(f.book)}》</p>${hook(f.effect)+(g.patterns.get(id)?.pulse.length?'<br>'+tag('有脉象摘词','#8a4b42'):'')}`:
     tag(d!.primary.join('、')||'未定',inks[d!.main])+`<b>${esc(id)}</b><p>${esc(h!.nature||'性味待核实')}</p>${hook(short(h!.category))}`
   return btn('pick',body,id,'entry')
 }).join('')||empty('未找到记录。请更换检索词或清除筛选。')}</div>
 <div class="pager">${btn('prev',icon('left'),'','square','上一页')} ${total?pageNo+1:0} / ${total} ${btn('next',icon('right'),'','square','下一页')}</div>`
}
function content(){
 active=-1
 treeObserver.disconnect()
 if(view==='导图'){
   work.innerHTML=result.length?treeScene(g,opts.center,trail,folded):'<div class="nomatch">'+(standardHits().length?btn('lookupStandard','查阅饮片标准 · '+standardHits().length+' 项','','jump'):'未找到相关条目')+'<br>'+btn('reset','清除检索','','jump')+'</div>'
   if(result.length){
     treeObserver.observe(work.querySelector('.canopy')!);connect(work)
   }
 }else if(view==='图谱')canvas()
 else catalog()
 if(!result.length)right.innerHTML=empty('没有匹配条目。')
 else details()
}
function render(headerToo=true){
 if(headerToo)header()
 refresh()
 if(view==='导图'&&q.trim())treeOpen=g.byId.has(opts.center)?'方':g.ontology.get(opts.center)!.main
 sidebar();content();tray()
}
function panel(name=''){
 drawer=name;document.body.dataset.panel=drawer
}
function focusOn(id:string,show=true){
 if(!g.byName.has(id)&&!g.byId.has(id))return
 if(view==='导图'){treePick(id);return}
 dialog.close();panel();q='';view='图谱';filters={};opts.center=id;opts.page=0;detail='药性'
 if(g.byId.has(id))opts.layers=[true,true,true,false]
 else if(opts.layers[3]||!opts.layers[1]&&!opts.layers[2])opts.layers=[true,true,true,false]
 resetPan();render()
 if(show&&innerWidth<=1000)panel('right')
}
function tray(){
 const audit=g.check(selected,pregnancy)
 bottom.innerHTML=`<div class="tray"><strong>${icon('box',21)}配伍沙盒 <small>${selected.length}/4</small></strong><div class="slots">${selected.map(n=>btn('add',esc(n)+icon('close',14),n,'picked','移除'+n)).join('')}
 ${selected.length<4?btn('addfind',icon('plus',16)+'选择药材','','pickadd'):''}</div>
 ${selected.length>=2?`<span class="quick ${audit.blocked?'bad':''}">${audit.blocked?'触发拦截':audit.matches.length?'同方 '+audit.matches.length+' 首':audit.warnings.length?'有注意事项':'未命中当前强规则'}</span>`:'<small class="quick">选取 2–4 味，实时核对</small>'}
 ${btn('box','配伍检测'+icon('right',16),'','primary')}</div>
 <div class="warning">${icon('warn',15)}<span>${notice}</span></div>`
}
function modal(head:string,body:string,wide=false){
 dialog.className=wide?'broad':''
 dialog.innerHTML=`<div class="modalHead"><h2>${head}</h2>${btn('dismiss',icon('close',19),'','square','关闭')}</div>${body}`
 if(!dialog.open)dialog.showModal()
 if(!wide)dialog.scrollTop=0
}
function add(n:string){
 if(selected.includes(n))selected=selected.filter(x=>x!==n)
 else if(g.byName.has(n)&&selected.length<4)selected.push(n)
 else{alertText('最多选择四味，先移除一项。');return}
 invalidate()
}
function invalidate(){
 attempt=false;opts.ideas=[];opts.layers[3]=false;if(!opts.layers.some(Boolean))opts.layers[0]=true
 tray();sidebar();content()
 if(dialog.open)box()
}
function menu(){
 const x=$<HTMLInputElement>('#herbFind').value.trim(),key=normalize(x)
 const hs=data.herbs.filter(h=>!selected.includes(h.name)&&(!key||[h.name,...h.aliases].some(a=>normalize(a).includes(key))))
 hs.sort((a,b)=>Number(b.name===x)-Number(a.name===x)||rank(a.name)-rank(b.name))
 $('#addList').innerHTML=hs.slice(0,x?24:12).map(h=>btn('add',esc(h.name)+(x&&!h.name.includes(x)?hook('异名命中'):''),h.name,'jump')).join('')||empty('无匹配药名')
}
function box(focus=false){
 const check=g.check(selected,pregnancy)
 const enough=selected.length>=2
 const excluded=selected.filter(n=>!g.eligible.has(n))
 const out=opts.ideas
 const banned=pregnancy||check.blocked
 const reasons=pregnancy?'已选妊娠情境，暂停全部推演。':check.blocked?'已触发风险拦截。':excluded.length?excluded.join('、')+' 不符合保守筛选条件。':''
 const joined=check.matches.map(f=>jump(f.id,f.members.length===selected.length?'完整匹配':'同方出现')).join('')
 const known=check.hits.map(e=>btn('rel',tag(e.relation_type,colors[e.severity])+esc(e.source_herb+' × '+e.target_herb)+icon('right',14),String(g.edges.indexOf(e)),'relrow')).join('')
 const rejected=check.conflicts.filter(([a,b])=>!g.pairEdges(a,b).some(e=>e.severity==='禁忌'||e.severity==='慎用')).map(([a,b])=>esc(a+' × '+b+' 命中同组禁配')).join(' ')
 modal('配伍检测与猜想沙盒',`<div class="warning">${icon('warn',16)}${notice}</div>
 <div class="boxgrid"><div class="boxleft">
 <div class="row"><strong>已选药材 ${selected.length} / 4</strong>${btn('clear','全部移除','','mini')}</div>
 <div class="selbox">${selected.map(n=>btn('add',esc(n)+icon('close',15),n,'picked')).join('')||hook('从下面选取 2–4 味药材')}</div>
 ${selected.length<4?'<input aria-label="查找添加药材" placeholder="查找药名或别名" id="herbFind"><div id="addList"></div>':''}
 <label class="preg"><input type="checkbox" id="pregnancy" ${pregnancy?'checked':''}>妊娠情境 · 仅检索，不推演</label>
 ${title('实时核对')}<p class="${check.blocked?'caution':'muted'}">${check.blocked?'命中拦截条件，禁止推演':enough?'未命中当前强规则，不代表安全。':'至少选择两味查看配伍。'}${rejected}</p>
 ${known}${check.warnings.map(w=>'<p class="caution">'+esc(w)+'</p>').join('')}
 ${enough?title('方剂匹配')+(joined||hook('未命中全部所选药物'))+check.related.map(f=>jump(f.id,'异名或相关品种')).join('')+[...new Set(check.partial.map(m=>m.f))].map(f=>jump(f.id,'部分共现')).join('')+title('药性对照')+(check.balances.map(e=>btn('balance',esc(e.source_herb+' × '+e.target_herb+' · '+e.relation_type),String(check.balances.indexOf(e)),'jump')).join('')||hook('未命中当前对照规则')):''}
 </div><div class="boxright"><h3>${icon('idea')} 未验证理论猜想</h3>
 <p>检查二味与三味组合，排除当前已知药对和任意同方子集。选择四味时仅研究其中的子集。</p>
 <button class="primary wide" data-act="generate" ${!enough||banned||excluded.length?'disabled':''}>生成未载搭配猜想</button>
 ${reasons?'<p class="caution">'+esc(reasons)+'</p>':''}
 ${attempt&&out.length===0?empty('严格查重或互补条件未通过。允许零结果，不放宽禁配规则。'):out.map((h,i)=>ideaBox(h,i)).join('')}
 <details><summary>哪些条目可以参与推演？</summary><p>仅限当前药典转录中性味、归经和功效可解析，主属唯一，四气为平、温、凉或寒的条目。排除毒性及重点关注项、妊娠警示、注意事项、强烈偏性及同组药名。不能排除未收录风险。</p></details></div></div>`,true)
 if(selected.length<4){menu();if(focus)$('#herbFind').focus()}
}


function help(){
 modal('数据与推演说明',`<div class="explainer"><p class="caution">${notice}</p>
 ${title('五行导图 · 从药材到方证')}<p>左侧展开五行分组，选药名后点分支标题查看全部条目。经典方剂可继续展开到证候和脉象，点上方路径返回。方证词条只记录目录引文中的关键词，按条或片段分组。搜索框可输入「无汗 脉浮紧」检索同段关键词。</p>
 <p>${data.profiles.length} 条档案，${data.patterns.length} 首方有证候索引，${data.patterns.filter(p=>p.pulse.length).length} 首有脉象摘词。未摘录不代表原书没有。${btn('standards','查阅 '+data.standards.length+' 项饮片标准','','jump')} 标准和药典目录不涵盖所有市售品种。</p>
 ${title('第一层 · 药性基底')}<p>${ext(data.sources.official,'2025 年版中国药典一部目录')} 核对 616 个单列品名。属性取自 ${ext(data.sources.open,'OpenPhar 转录')}，大黄、苦杏仁缺项另附大学数据库依据。未逐字核对全部正文。缺项和未标明均不能视为无毒。总录含 ${data.herbs.length-616} 个额外索引或导入项。异名包含保守检索对照，不保证为同一基原。</p>
 <p>酸木、苦火、甘土、辛金、咸水。肝胆木、心小肠火、脾胃土、肺大肠金、肾膀胱水。每项一票，淡、涩、三焦、心包不计票。保留同分并列。主功效分类通常取功能首项。</p>
 ${title('第二层 · 配伍关系')}<p>${ext(data.sources.db,'DB4403/T 142—2021 附录 C、D、E')}。传统反畏、相关炮制品的保守扩展以及重点毒性叠加均按项目禁配拦截。妊娠警示单列。${ext(data.sources.pair,'相须相使示例')}。五行生克、寒热和升降仅属理论对照。五行生克按单一主属推导，遇并列不推导。</p>
 ${title('第三层 · 方源与猜想')}<p>${ext(data.sources.classic,'国家中医药管理局首批名方目录')}。当前共 ${data.formulas.length} 首方，角色来自各方所列方解。病机与功效为学习性编注，有待逐项复核。虚线表示猜想，实线按图例表示已收录或规则推导关系。查重覆盖库内方剂和 ${data.pairs.length} 条收录边，无法证明历史首创。</p>
 <p>可拖动画布，滚轮缩放，按 / 搜索。按节点聚焦，点击连线查解释。单显五行基底查看分组，筛选关系类型查看更多理论边。</p></div>`)
}
function clean(){filters={};q='';opts.matches=null;opts.relation='';opts.page=pageNo=menuIndex=0;resetPan()}
function matchDialog(){
 modal('匹配条目 · '+result.length,`<div class="explainer">${result.map(id=>btn('selectMatch',esc(label(id))+hook(g.byId.get(id)?.book||short(g.byName.get(id)?.category||''))+icon('right',15),id,'relrow')).join('')}</div>`)
}
function treePick(id:string,back=false){
 if(!back&&opts.center!==id)trail=[...trail.slice(-11),opts.center]
 if(g.byName.has(id)){
   const d=g.ontology.get(id)!
   if(!d.primary.includes(treeOpen))treeOpen=d.main
 }else if(treeOpen==='方')treeOpen=''
 dialog.close();panel();clean();folded.clear();opts.center=id;detail='药性';render()
}
function patternDetails(f:Formula){
 const parts=entries(g.patterns.get(f.id))
 if(!parts.length)return title('方证摘词')+empty('待核实，请查原文。')
 return title('方证摘词 · 目录引文')+parts.map(t=>`<section class="quote"><b>${esc(t.label)}</b>
 <p><strong>证候</strong>${esc(t.symptoms.join('、')||'本段未摘录')}</p>
 <p><strong>脉象</strong>${esc(t.pulse.join('，')||'本段未摘录')}</p></section>`).join('')+
 '<p class="subtle">按原文语境分列，仅供检索。摘词省略上下文和部分条件，不能据此辨证选方。</p>'+ext(f.url,f.locator)
}
function profileDetails(h:Herb){
 const p=g.profiles.get(h.name)
 const links=data.standards.filter(s=>s.herb===h.name)
 return (p?title('药材档案 · 转录摘词')+
   fact('基原',esc(p.origin))+fact('部位',esc(p.part))+fact('炮制词',esc(p.processing))+
   fact('主治词',esc(p.indications.join('、')))+
   '<p class="subtle">部位含形态信息。炮制词不代表步骤。主治仅摘录首组部分关键词。</p>'+
   (p.caution&&p.caution!==h.notes?'<p class="caution">'+esc(p.caution)+'</p>':'')+ext(p.source,'核对转录条目'):'')+
   (links.length?btn('standards','关联饮片标准 · '+links.length,h.name,'jump'):'')
}
function filterList(value:string){
 let visible=0
 for(const el of dialog.querySelectorAll<HTMLElement>('.browseRows > *')){
   el.hidden=!normalize(el.textContent||'').includes(normalize(value))
   if(!el.hidden)visible++
 }
 const num=dialog.querySelector('#withinCount')
 if(num)num.textContent=visible+' 项'
}
function browse(name:string,note:string,rows:string[],caption='搜索列表'){
 modal(esc(name),`<div class="explainer"><p class="subtle">${esc(note)}</p>
 ${rows.length>6?`<div class="finder"><input id="within" autocomplete="off" aria-label="${caption}" placeholder="${caption}"><small id="withinCount">${rows.length} 项</small></div>`:''}
 <div class="browseRows">${rows.join('')||empty('本库暂无可展示的记录。')}</div></div>`)
 dialog.scrollTop=0
}
function standards(n:string,search=''){
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
 const rows=data.standards.filter(s=>!n||s.herb===n).map(s=>
  `<div class="standard"><strong>${esc(s.name)}</strong> ${tag(s.batch)}
  ${s.date>today?tag('未到实施日','#a54c30'):''}<br>${hook('批件号 '+s.code+' · 实施日 '+s.date)}<br>${ext(s.url,'查看目录')} ${s.herb?jump(s.herb,'药材索引'):hook('药材关联待核')}</div>`)
 browse((n?n+' · ':'')+'饮片标准索引','收录部分全国中药饮片炮制规范。实施日按目录列示，状态按设备日期提示。此处仅作标准检索，不代表在售清单，也不沿用相关药材的配伍判断。',rows,'检索品名、批件号、年份')
 if(search){$<HTMLInputElement>('#within').value=search;filterList(search)}
}
function branchList(i:number){
 const b=branches(g,opts.center)[i]
 if(g.byId.has(opts.center)&&i!==1){action('passages','');return}
 browse(label(opts.center)+' · '+b.label,b.note,b.items.map(leaf))
}
function showCycle(text:string){
 const c=opts.center
 const rows=data.herbs.filter(h=>g.cycleOf(c,h.name)===text).map(h=>{
   const x=g.check([c,h.name])
   return btn('compare',esc(h.name)+hook(g.ontology.get(h.name)!.main+' · '+h.qi)+
    (x.blocked?tag('风险拦截','#ae3d31'):x.warnings.length?tag('有提示','#945a25'):'')+icon('right',14),h.name,'relrow')
 })
 browse(c+' · '+text,'仅比较主属唯一的药材，按目录顺序显示。点击查看双边映射与风险提示。相生不能证明可合用，相克也不是禁忌判定。',rows,'在本组搜索药名')
}
function showCo(peer:string){
 const c=opts.center
 const forms=g.occurrences(c).find(x=>x.peer===peer)!.forms
 const risk=g.check([c,peer]).blocked?'命中风险拦截。':''
 browse(c+'与'+peer+' · 同现 '+forms.length+' 首',risk+'同名组成统计，含制法另见或备选项。不能证明安全或协同。',forms.map(f=>{
   const kinds=[c,peer].map(n=>n+' · '+f.members.find(m=>m.herb===n)!.kind)
   return btn('pick',esc(f.name)+hook(kinds.join(' / '))+icon('right',14),f.id,'relrow')
 }))
}
function action(act:string,val:string){
 switch(act){
 case 'network':view='图谱';focusOn(opts.center,false);break
 case 'treeGroup':treeOpen=treeOpen===val?'':val;sidebar();break
 case 'treeBack':{const id=trail.at(-Number(val));trail=trail.slice(0,-Number(val));if(id)treePick(id,true);break}
 case 'rootDetails':detail='药性';details();panel('right');if(innerWidth>1000){right.animate([{background:'#e4eee2'},{background:'#fffefa'}],500);right.focus()}break
 case 'branch':branchList(+val);break
 case 'fold':if(folded.has(+val))folded.delete(+val);else folded.add(+val);content();break
 case 'lookupStandard':$('#results').hidden=true;standards('',q);break
 case 'standards':standards(val);break
 case 'cycles':branchList(0);break
 case 'cycle':showCycle(val);break
 case 'compare':dialog.close();showEdge(g.theory(opts.center,val).find(e=>e.relation_type.startsWith('五行'))!);break
 case 'coList':branchList(2);break
 case 'co':showCo(val);break
 case 'passages':modal(esc(label(opts.center))+' · 分条核对','<div class="explainer">'+patternDetails(g.byId.get(opts.center)!)+'</div>');dialog.scrollTop=0;break

 case 'matches':matchDialog();break
 case 'selectMatch':dialog.close();opts.center=val;detail='药性';opts.page=0;resetPan();content();break
 case 'pick':focusOn(val);break
 case 'view':
   view=val;clean();panel();trail=[];folded.clear()
   if(view==='导图')treeOpen=g.ontology.get(opts.center)?.main||''
   if(view==='图谱')opts.layers=[true,true,true,false]
   render();break
 case 'reset':clean();treeOpen=g.ontology.get(opts.center)?.main||'土';render();break
 case 'defaults':case 'center':clean();opts.layers=[true,true,true,false];if(act==='center'){opts.center='黄芪';detail='药性'}render();break
 case 'filter':{
  const [k,v]=val.split(':');if(filters[k]===v||!v)delete filters[k];else filters[k]=v
  pageNo=opts.page=0;resetPan();render();break
 }
 case 'toggle':case 'solo':{
   view='图谱';clean()
   if(act==='solo')opts.layers=opts.layers.map((_,i)=>String(i)===val)
   else opts.layers[+val]=!opts.layers[+val]
   if(!opts.layers.some(Boolean))opts.layers[+val]=true
   if(g.byId.has(opts.center)&&!opts.layers[2]){opts.center=g.byId.get(opts.center)!.members[0].herb;detail='药性'}
   if(opts.layers[3]&&opts.ideas.length)opts.center=opts.ideas[0].names[0]
   if(!opts.layers[3]&&!opts.layers[1]&&!opts.layers[2])detail='药性'
   render();if(val==='3'&&opts.layers[3]&&!opts.ideas.length)box(true)
   break
 }
 case 'prev':case 'next':{
  const plus=act==='next'?1:-1
  if(view==='图谱'){opts.page=(opts.page+model.pages+plus)%model.pages;active=-1;resetPan();canvas()}
  else{const pages=Math.max(1,Math.ceil(result.length/24));pageNo=(pageNo+pages+plus)%pages;catalog()}
  break
 }
 case 'detail':dialog.close();detail=val;panel('right');details();break
 case 'back':details();break
 case 'rel':dialog.close();showEdge(g.edges[+val]);break
 case 'balance':dialog.close();showEdge(g.check(selected,pregnancy).balances[+val]);break
 case 'setpair':selected=val.split('|');invalidate();box();break
 case 'add':add(val);break
 case 'clear':selected=[];invalidate();break
 case 'addfind':case 'box':box(act==='addfind');break
 case 'generate':attempt=true;opts.ideas=g.generate(selected,pregnancy);box();break
 case 'idea':{
  const idea=opts.ideas[+val]
  opts.ideas=[idea,...opts.ideas.filter(t=>t!==idea)]
  dialog.close();panel();clean();view='图谱';detail='药性';opts.center=idea.names[0];opts.layers=[true,false,false,true];render();showLine(model.lines.find(x=>x.idea===idea)!);break
 }
 case 'dismiss':dialog.close();break
 case 'help':help();break
 case 'plus':case 'minus':zoom=Math.max(.5,Math.min(3.5,zoom*(act==='plus'?1.2:1/1.2)));move();break
 case 'fit':resetPan();move();break
 case 'aside':panel(drawer===val?'':val);break
 case 'closeaside':panel();break
 }
}
document.addEventListener('click',e=>{
 const el=e.target as Element
 if(el===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.x||e.clientX>b.right||e.clientY<b.y||e.clientY>b.bottom)dialog.close();return}
 if(!el.closest('.search'))$('#results').hidden=true
 const node=el.closest<HTMLElement>('[data-node]')?.dataset.node
 if(node){
    if(node.startsWith('ref-')){showLine({a:opts.center,b:node,type:'溯源',title:'典籍出处',formula:g.byId.get(opts.center)});return}
    if(node.startsWith('el-')){filters={element:node.slice(3)};opts.page=0;render();return}
    if(node===opts.center){details();panel('right');return}
    focusOn(node);return
 }
 const target=el.closest<HTMLElement>('[data-line]')
 if(target){active=Number(target.dataset.line);showLine(model.lines[active]);canvas();return}
 const b=el.closest<HTMLElement>('[data-act]')
 if(b)action(b.dataset.act!,b.dataset.val||'')
})
document.addEventListener('change',e=>{
 const el=e.target as HTMLInputElement
 if(el.dataset.filter)action('filter',el.dataset.filter+':'+el.value)
 if(el.id==='pregnancy'){pregnancy=el.checked;invalidate()}
})
document.addEventListener('input',e=>{
 const el=e.target as HTMLInputElement
 if(el.id==='herbFind')menu()
 if(el.id==='within')filterList(el.value)
 if(el.id==='query'){
   trail=[];folded.clear()
   if(opts.layers[3])opts.layers=[true,true,true,false]
   q=el.value;opts.page=pageNo=menuIndex=0;resetPan();render(false);suggestions()
 }
})
document.addEventListener('keydown',e=>{
 const t=e.target as HTMLElement
 if(e.key==='Escape'&&!dialog.open){$('#results').hidden=true;panel();if(q)action('reset','')}
 if(e.key==='/'&&!dialog.open&&t.tagName!=='INPUT'){e.preventDefault();$<HTMLInputElement>('#query').select()}
 if(t.id==='query'&&!e.isComposing){
   if(e.key==='Enter')e.preventDefault()
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();menuIndex=Math.max(0,Math.min(7,result.length-1,menuIndex+(e.key==='ArrowDown'?1:-1)));suggestions()}
   if(e.key==='Enter'&&!result.length&&standardHits().length){action('lookupStandard','');return}
   if(e.key==='Enter'&&result[menuIndex]){if(opts.relation&&view!=='导图'){$('#results').hidden=true;return}focusOn(result[menuIndex])}
 }
 if(t.id==='herbFind'&&e.key==='Enter'&&!e.isComposing)document.querySelector<HTMLButtonElement>('#addList button')?.click()
 if((e.key==='Enter'||e.key===' ')&&t.hasAttribute('tabindex')&&t.matches('[data-node],[data-line]')){e.preventDefault();t.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
})
let resizeTimer=0
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=window.setTimeout(()=>{if(view==='图谱')canvas()},160)})
document.body.insertAdjacentHTML('beforeend',`<div id="mobilebar">${btn('aside',icon('filter',16)+'筛选','left')+btn('aside',icon('info',16)+'详情','right')}</div>`)
render()
