import test from 'node:test'
import assert from 'node:assert/strict'
import {dataset,verify} from '../tools/lib.mjs'
import {layout} from '../src/graph.ts'
import {pairsOf} from '../src/model.ts'

const data=dataset(), graph=verify(data)
test('风险优先显示，保留原配伍边，来源可定位',()=>{
 const sides=['全蝎','蜈蚣']
 const list=graph.pairEdges(...sides)
 assert(list.some(e=>e.severity==='协同')&&list.some(e=>e.severity==='禁忌'))
 const l=layout(graph,{center:sides[0],layers:[true,true,true,false],relation:'',matches:null,ideas:[],page:0})
 const line=l.lines.find(t=>t.info&&[t.a,t.b].includes(sides[1]))
 assert.equal(line?.type,'禁忌')
 for(const e of list)assert(new URL(e.citation).hostname)
 assert.equal(graph.preg.get('赭石'),'慎用')
 assert(graph.check(['代赭','当归'],true).blocked)
 assert.equal(graph.generate(['黄芪','儿茶'],true).length,0)
 for(const [k,ns] of Object.entries(data.rules.pregnant)){
   for(const n of ns){
     assert.equal(graph.preg.get(n),k)
     assert(!graph.eligible.has(n))
     assert.equal(graph.check([n],true).blocked,true)
   }
 }
 for(const group of data.rules.groups)for(const a of group.left)for(const b of group.right){
   for(const ns of [[a,b],[b,a]]){
     const q=graph.check(ns)
     assert(q.blocked&&q.hits.some(e=>e.relation_type===group.type&&e.severity==='禁忌'))
     assert.deepEqual(graph.generate(ns),[])
   }
 }
})
test('隐含同组药名、全部同方配对和高等级边均被排除',()=>{
 const alts=new Map()
 for(const family of data.rules.related)for(const n of family)alts.set(n,family)
 function excluded(a,b){
   for(const x of alts.get(a)??[a])for(const y of alts.get(b)??[b]){
     assert(graph.isKnown(x,y))
     assert.equal(graph.infer([x,y]),null)
     assert.equal(graph.infer([y,x]),null)
   }
 }
 for(const f of data.formulas)for(const [x,y] of pairsOf(f.members))excluded(x.herb,y.herb)
 for(const e of graph.edges){
   excluded(e.source_herb,e.target_herb)
   if(['禁忌','慎用'].includes(e.severity))assert(graph.check([e.target_herb,e.source_herb]).blocked)
 }
 for(const [a,b] of pairsOf([...graph.high])){
   assert(graph.pairEdges(a,b).some(e=>e.severity==='禁忌'&&e.relation_type==='毒性叠加'))
 }
})
test('拒绝重叠 ID 或无效补录链，完整属性保留证据',()=>{
 for(const k of ['el-木','ref-f001','f001']){
   const d=structuredClone(data)
   d.herbs.push({...d.herbs[0],no:0,name:k,title:k,aliases:[]})
   assert.throws(()=>verify(d),/冲突/)
 }
 const bad=structuredClone(data)
 bad.herbs.find(h=>h.supplement).supplement='data:text/plain,fake'
 assert.throws(()=>verify(bad),/URL/)
 for(const h of data.herbs.filter(h=>h.no))assert(h.evidence_level&&h.standard&&h.source)
})
