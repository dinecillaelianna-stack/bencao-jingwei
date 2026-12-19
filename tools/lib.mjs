import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createGraph} from '../src/engine.ts'
import {flavors,organs,normalize} from '../src/model.ts'
export const read=key=>JSON.parse(fs.readFileSync('data/'+key+'.json','utf8'))
export function dataset(ext=read('extensions')){
 const data={standards:read('standards'),rules:read('rules'),sources:read('sources')}
 for(const key of ['herbs','formulas','pairs','patterns','profiles'])data[key]=[...read(key),...(ext[key]??[])]
 return data
}
export function verify(data){
 const count=read('official'),names=new Map(),ids=new Set()
 const bad=s=>typeof s!=='string'||!s.trim()||/[\x00-\x08<>]/.test(s)
 const str=(s,msg='字符串无效')=>assert(!bad(s),msg+' '+JSON.stringify(s))
 function url(s){str(s);assert(/^https?:\/\/[^\s<>"']+$/i.test(s)&&new URL(s).hostname,'来源 URL 无效 '+s)}
 const list=(l,legal)=>{assert(Array.isArray(l)&&new Set(l).size===l.length,'重复或非数组 '+l);for(const t of l){str(t);if(legal)assert(legal.includes(t),'枚举值错误 '+t)}}
 for(const h of data.herbs){
   for(const k of ['name','title','category','evidence_level','standard','toxicity','qi'])str(h[k],k)
   for(const k of ['notes','action','nature','latin'])assert(typeof h[k]==='string',k)
   assert(h.name.length<=30&&!/[|\\/:#]/.test(h.name),'药材名含保留符号或太长')
   assert(!/^(el|ref)-/.test(h.name),'药名与图谱保留标记冲突')
   list(h.flavor,flavors);list(h.channels,organs);list(h.aliases)
   assert(['寒','热','温','凉','平','待核实'].includes(h.qi),'未知四气')
   assert(['大毒','小毒','有毒','未标明','待核实','剧毒','有大毒','有小毒'].includes(h.toxicity),'未知毒性')
   assert(Number.isInteger(h.no)&&h.no>=0&&(!h.no||count[h.no-1]===h.title),'目录索引错误')
   url(h.source);if(h.supplement)url(h.supplement)
   for(const a of [h.name,...h.aliases]){
     const k=normalize(a)
     assert(!names.has(k),'重名或歧义别名 '+a+' 与 '+names.get(k))
     names.set(k,h.name)
   }
 }
 assert.deepEqual(data.herbs.filter(h=>h.no).map(h=>h.title),count)
 let keys=new Set(data.herbs.map(h=>h.name))
 const ref=n=>assert(keys.has(n),'悬空药名 '+n)
 for(const v of Object.values(data.sources))url(v)
 for(const [a,b] of Object.entries(data.rules.aliases))assert.equal(names.get(normalize(a)),b,'异名映射 '+a)
 for(const group of [...data.rules.related,...Object.values(data.rules.pregnant),data.rules.controlled,...data.rules.groups.flatMap(x=>[x.left,x.right])]){list(group);group.forEach(ref)}
 for(const f of data.formulas){
   for(const k of ['name','id','locator','chapter','mechanism','effect','book','evidence_level'])str(f[k],k)
   assert(/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(f.id)&&!ids.has(f.id),'重复或非法方剂 ID '+f.id)
   assert(!names.has(normalize(f.id))&&!/^(el|ref)-/.test(f.id),'方剂 ID 与药名或图谱保留标记冲突')
   ids.add(f.id);url(f.url);if(f.roleURL)url(f.roleURL)
   assert(f.members?.length>0,'方剂缺组成')
   list(f.members.map(m=>m.herb))
   for(const m of f.members){
     ref(m.herb);str(m.original);str(m.kind);str(m.role)
     assert(/^(待核实|[君臣佐使]{1,3})$/.test(m.role)&& (m.role==='待核实'||f.roleURL),'角色缺来源 '+f.name)
   }
 }
 const codes=new Set()
 for(const s of data.standards){
   str(s.code);str(s.batch);str(s.name);url(s.url)
   assert(!codes.has(s.code),'重复标准编号 '+s.code);codes.add(s.code)
   if(s.herb!=='')ref(s.herb)
   assert(/^\d{4}-\d{2}-\d{2}$/.test(s.date)&&new Date(s.date).toISOString().startsWith(s.date),'实施日期无效')
 }
 const profileNames=new Set(),patternIds=new Set()
 for(const x of data.profiles){
   ref(x.name);assert(!profileNames.has(x.name),'重复药材资料 '+x.name);profileNames.add(x.name)
   assert.equal(x.source,data.herbs.find(h=>h.name===x.name).source,'资料来源与药材不符 '+x.name)
   for(const k of ['origin','part','processing','caution'])if(x[k]!=='')str(x[k],k)
   list(x.indications)
 }
 for(const x of data.patterns){
   const f=data.formulas.find(v=>v.id===x.id)
   assert(f&&!patternIds.has(x.id),'方证缺少对应方或重复 '+x.id);patternIds.add(x.id)
   assert.equal(x.url,f.url,'方证出处链接不符');assert.equal(x.source,f.locator,'方证条目不符')
   list(x.symptoms);list(x.pulse)
   if(x.passages){
     assert(Array.isArray(x.passages)&&x.passages.length)
     for(const part of x.passages){
       str(part.label);list(part.symptoms,x.symptoms);list(part.pulse,x.pulse)
     }
     for(const field of ['symptoms','pulse'])assert.deepEqual(new Set(x.passages.flatMap(part=>part[field])),new Set(x[field]),'分条关键词不全 '+f.name)
   }
 }
 const graph=createGraph(data)
 for(const e of graph.edges){
   ref(e.source_herb);ref(e.target_herb);assert.notEqual(e.source_herb,e.target_herb)
   assert(['禁忌','慎用','协同','制衡'].includes(e.severity));str(e.relation_type);str(e.mechanism);url(e.citation)
   if(/十八反|十九畏|毒性叠加|剧毒|高等级|禁忌|不宜同用/.test(e.relation_type))assert.equal(e.severity,'禁忌','强规则不可降级')
 }
 return graph
}
