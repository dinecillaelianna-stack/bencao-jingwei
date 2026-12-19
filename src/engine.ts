import {derive,cycles,elements,normalize,pairsOf,pairKey} from './model.ts'
import type {Data,Edge,Herb,Formula,Idea} from './model.ts'
const inter=(a:string[],b:string[])=>a.some(x=>b.includes(x))
const opposes=(a:string,b:string,x:RegExp,y:RegExp)=>x.test(a)&&y.test(b)||x.test(b)&&y.test(a)
const add=<T>(m:Map<string,T[]>,k:string,v:T)=>{const arr=m.get(k)??[];arr.push(v);m.set(k,arr)}
export const version='1.1'
export function createGraph(data:Data){
 const {rules,formulas,pairs,herbs,sources}=data
 const byName=new Map(herbs.map(h=>[h.name,h]))
 const byId=new Map(formulas.map(f=>[f.id,f]))
 const ontology=new Map(herbs.map(h=>[h.name,derive(h)]))
 const profiles=new Map(data.profiles.map(v=>[v.name,v]))
 const patterns=new Map(data.patterns.map(v=>[v.id,v]))
 const shared=new Map<string,Map<string,Formula[]>>()
 const lookup=new Map<string,string>()
 const families=new Map<string,string>()
 const references=new Map<string,Formula[]>()
 const exact=new Map<string,Formula[]>()
 const indexed=new Map<string,Edge[]>()
 const adj=new Map<string,Edge[]>()
 const known=new Set<string>(), denied=new Set<string>()
 const edges:Edge[]=[]
 const high=new Set(rules.controlled)
 const preg=new Map<string,string>()
 for(const [k,group] of Object.entries(rules.pregnant))for(const n of group)if(!preg.has(n))preg.set(n,k)
 for(const h of herbs){
   for(const word of [h.name,...h.aliases])lookup.set(normalize(word),h.name)
   if(/大毒|小毒|有毒|剧毒/.test(h.toxicity+h.nature))high.add(h.name)
   if(/孕妇.{0,6}(禁|忌)/.test(h.notes)&&!preg.has(h.name))preg.set(h.name,'禁用')
   if(/孕妇/.test(h.notes)&&!preg.has(h.name))preg.set(h.name,'慎用')
 }
 for(const a of rules.related)for(const b of a)families.set(b,a[0])
 const resolve=(x:string)=>lookup.get(normalize(x))
 const family=(x:string)=>families.get(x)??x
 const familyKey=(a:string,b:string)=>pairKey(family(a),family(b))
 function index(edge:Edge){
   const {source_herb:a,target_herb:b,severity}=edge
   edges.push(edge); add(indexed,pairKey(a,b),edge);add(adj,a,edge);add(adj,b,edge)
   known.add(familyKey(a,b))
   if(severity==='禁忌'||severity==='慎用')denied.add(familyKey(a,b))
 }
 for(const g of rules.groups)for(const a of g.left)for(const b of g.right)index({
   source_herb:a,target_herb:b,relation_type:g.type,severity:'禁忌',citation:sources.db+'#page=13',
   mechanism:g.type+'组内交叉命中。附录 C 的传统禁配，含项目对异名、相关品种与炮制品的保守扩展。'
 })
 for(const p of pairs)index(p)
 // 按正文的不宜同用名单建立显式边，双向拦截，保留来源。
 for(const h of herbs)for(const match of (h.notes+'。'+(profiles.get(h.name)?.caution||'')).matchAll(/不宜与([^。；]+?)同用/g)){
   for(const word of match[1].split('、')){
     const b=resolve(word)
     if(!b||b===h.name)continue
     const links=indexed.get(pairKey(h.name,b))
     if(links?.some(l=>l.severity==='禁忌'))continue
     index({source_herb:h.name,target_herb:b,relation_type:b==='藜芦'?'十八反':b==='五灵脂'?'十九畏':'药典不宜同用',severity:'禁忌',mechanism:'条目注意事项列出不宜同用，保守排除。',citation:h.source})
   }
 }
 for(const [a,b] of pairsOf([...high]))index({source_herb:a,target_herb:b,relation_type:'毒性叠加',severity:'禁忌',mechanism:'两项均在毒性标识或项目重点排除表内，按保守规则拦截。此边不表示已测得相互作用。',citation:sources.db+'#page=15'})
 for(const f of formulas){
   const items=f.members.map(m=>m.herb)
   for(const n of new Set(items))add(exact,n,f)
   for(const n of new Set(items.map(family)))add(references,n,f)
   for(const [a,b] of pairsOf(items)){
     known.add(familyKey(a,b))
     // 仅统计相同药名的组成记录，出现次数不参与安全判断。
     for(const [x,y] of [[a,b],[b,a]]){
       if(!shared.has(x))shared.set(x,new Map())
       add(shared.get(x)!,y,f)
     }
   }
 }
 const pairEdges=(a:string,b:string)=>indexed.get(pairKey(a,b))??[]
 const isKnown=(a:string,b:string)=>known.has(familyKey(a,b))
 const isDenied=(a:string,b:string)=>denied.has(familyKey(a,b))
 function occurrences(name:string){
   return [...(shared.get(name)??[])].map(([peer,forms])=>({peer,forms})).sort((a,b)=>b.forms.length-a.forms.length)
 }
 function cycleOf(a:string,b:string){
   const u=ontology.get(a),v=ontology.get(b)
   if(u?.primary.length!==1||v?.primary.length!==1)return
   return cycles.find(t=>t[0]===u.main&&t[2]===v.main||t[0]===v.main&&t[2]===u.main)
 }
 function theory(a:string,b:string){
   const x=byName.get(a)!,y=byName.get(b)!,u=ontology.get(a)!,v=ontology.get(b)!
   const result:Edge[]=[]
   function push(label:string,detail:string){result.push({source_herb:a,target_herb:b,relation_type:label,severity:'制衡',mechanism:detail+'。属性对照推导，仅为理论差异。',citation:x.source})}
   if(opposes(x.qi,y.qi,/[寒凉]/,/[温热]/))push('寒热相制',a+'属'+x.qi+'，'+b+'属'+y.qi)
   if(opposes(u.movement,v.movement,/^升浮$/,/^沉降$/))push('升降相逆',a+u.movement+'，'+b+v.movement)
   if(opposes(x.action,y.action,/燥湿|燥痰/,/润|生津/))push('燥润相抵','功效摘要同时命中燥湿或燥痰与润养或生津')
   if(opposes(x.action,y.action,/补|益气|滋阴/,/泻下|泻火|通便|攻积/))push('补泻相反','功效摘要同时命中补益和泻下、泻火或通便')
   const cycle=cycleOf(a,b)
   if(cycle)result.push({source_herb:a,target_herb:b,relation_type:'五行相'+cycle[1],severity:'制衡',
     mechanism:a+'主属'+u.main+'，'+b+'主属'+v.main+'。按单一主属推导为'+cycle+'。仅描述五行方向，不能据此判断合用效果或禁忌。',citation:sources.cycle})
   return result
 }
 function check(input:string[],pregnancy=false){
   const names=input.map(s=>resolve(s)??s)
   if(new Set(names).size!==names.length||names.some(n=>!byName.has(n))||names.length>4)throw Error('药名未收录、重复或超过四味')
   const combos=pairsOf(names)
   const hits=combos.flatMap(([a,b])=>pairEdges(a,b))
   const conflicts=combos.filter(([a,b])=>isDenied(a,b))
   const warnings=names.flatMap(n=>{
     const h=byName.get(n)!
     const extra=profiles.get(n)?.caution
     return [extra&&extra!==h.notes?n+' · '+extra:'',high.has(n)?n+' · 毒性标识或重点排除表':'',preg.has(n)?n+' · 妊娠'+preg.get(n):'',h.notes?n+' · '+h.notes:'',!h.no&&!h.reviewed?n+' · 资料未核实':''].filter(Boolean)
   })
   const matches=names.length?formulas.filter(f=>names.every(n=>f.members.some(m=>m.herb===n))):[]
   const related=names.length?formulas.filter(f=>!matches.includes(f)&&names.every(n=>f.members.some(m=>family(m.herb)===family(n)))):[]
   const partial=combos.flatMap(([a,b])=>(references.get(family(a))??[]).filter(f=>!matches.includes(f)&&!related.includes(f)&&f.members.some(m=>family(m.herb)===family(b))).map(f=>({a,b,f})))
   const blocked=conflicts.length>0||names.some(n=>high.has(n)||(pregnancy&&preg.has(n)))
   return {names,hits,conflicts,blocked,warnings,matches,related,partial,balances:combos.flatMap(([a,b])=>theory(a,b))}
 }
 // 保守输出池。来源不足、特殊人群警示、已标毒性或存在注意条目的记录不参与推演。
 const eligible=new Set(herbs.filter(h=>h.no>0&&h.evidence_level.startsWith('B')&&!high.has(h.name)&&!preg.has(h.name)&&!h.notes&&!profiles.get(h.name)?.caution&&h.toxicity==='未标明'&&
    h.action&&h.channels.length&&h.flavor.length&&['平','温','凉','寒'].includes(h.qi)&&ontology.get(h.name)!.primary.length===1&&
    !/虫|攻下|峻|堕胎|催产|杀|涌吐|外用|破血/.test(h.action)&&!/大寒|大热/.test(h.nature)).map(h=>h.name))
 function allowed(ns:string[]){
   if(ns.length<2||ns.length>3||ns.some(n=>!eligible.has(n)))return false
   for(let i=0;i<ns.length;i++)for(let j=0;j<i;j++)if(family(ns[i])===family(ns[j])||isDenied(ns[i],ns[j])||isKnown(ns[i],ns[j]))return false
   return true
 }
 const links=cycles.slice(0,5)
 function infer(ns:string[]):Idea|null{
   if(!allowed(ns))return null
   const p=ns.map(n=>ontology.get(n)!), items=ns.map(n=>byName.get(n)!)
   const bridge=links.filter(l=>p.some(t=>t.main===l[0])&&p.some(t=>t.main===l[2]))
   const common=items[0].channels.filter(c=>items.every(h=>h.channels.includes(c)))
   const thermal=items.some(h=>/寒|凉/.test(h.qi))&&items.some(h=>h.qi==='温')
   if(!bridge.length||(!common.length&&!thermal)||ns.length===3&&new Set(p.map(t=>t.main)).size===3&&bridge.length<2)return null
   const complement=bridge.join('、')+' · '+[common.length?'同归'+common.join('、')+'经':'',thermal?'寒温方向不同':''].filter(Boolean).join('，')
   return {names:ns,status:'未验证理论猜想',coverage:'基于当前语料未见记载',complement,
     path:[...p.map((d,i)=>ns[i]+'（'+items[i].qi+'）'+d.trace+'，主属'+d.main),'相生环 '+elements.join(' → ')+' → 木。此组命中'+complement,
       '按药名、同组异名及相关炮制品逐对检查，未命中禁配表、已知药对或 '+formulas.length+' 首方的共同组成。'],
     risk:items.map(h=>h.name+'偏性标注为'+h.qi).join('，')+'。'+(thermal?'寒温并存不代表相互抵消。':'需留意同向偏性叠加。')+'查重范围有限，毒性、相互作用及实际效果均未知。'}
 }
 function generate(input:string[],pregnancy=false){
   const audit=check(input,pregnancy)
   const seed=audit.names
   if(seed.length<2||audit.blocked||pregnancy||seed.some(n=>!eligible.has(n)))return []
   const out:Idea[]=[]
   function offer(ns:string[]){
     const idea=infer(ns)
     if(idea&&!out.some(o=>o.names.length===ns.length&&o.names.every(n=>ns.includes(n))))out.push(idea)
   }
   if(seed.length===3)offer(seed)
   for(const ns of pairsOf(seed))offer(ns)
   if(seed.length===4)for(let i=0;i<4;i++)offer(seed.filter((_,j)=>i!==j))
   if(seed.length===2&&allowed(seed)){
     for(const n of eligible){offer([...seed,n]);if(out.length>=4)break}
   }
   return out.slice(0,5)
 }
 return {data,patterns,profiles,occurrences,cycleOf,byName,byId,ontology,exact,references,edges,adj,pairEdges,resolve,family,check,theory,known,isDenied,isKnown,high,preg,eligible,allowed,infer,generate}
}
export type Graph=ReturnType<typeof createGraph>
