import test from 'node:test'
import assert from 'node:assert/strict'
import {dataset,verify,read} from '../tools/lib.mjs'
import {merge} from '../tools/import.mjs'
import {groups,branches,passageMatch,treeScene} from '../src/tree.ts'
import {layout} from '../src/graph.ts'

const data=dataset(),g=verify(data)
test('分类树覆盖全部药名，主属并列全部计入，未定也可浏览',()=>{
 const index=groups(g,[...g.byName.keys()])
 assert.equal(new Set(index.flatMap(x=>x.names)).size,g.byName.size)
 for(const [n,d] of g.ontology){
   assert.deepEqual(index.filter(x=>x.names.includes(n)).map(x=>x.element),d.primary.length?d.primary:['未定'])
   const [theory,records,shared,forms]=branches(g,n)
   assert.equal(theory.items.length,d.primary.length===1?4:0)
   assert.equal(forms.items.length,g.exact.get(n)?.length||0)
   for(const item of records.items){
     const e=g.edges[+item.val]
     assert([e.source_herb,e.target_herb].includes(n))
     assert.equal(item.warning,g.isDenied(n,item.text))
   }
   for(const item of shared.items)assert(g.isKnown(n,item.text))
 }
 assert(treeScene(g,'黄芪',[],new Set()).includes('当归补血汤'))
})
test('五行相生相克只按唯一主属判方向，不能覆盖拦截或生成已知配伍',()=>{
 const unique=['木','火','土','金','水'].map(e=>[...g.ontology].find(([n,d])=>d.primary.length===1&&d.main===e)[0])
 for(let i=0;i<5;i++){
   const a=unique[i],b=unique[(i+1)%5],c=unique[(i+2)%5]
   assert(g.cycleOf(a,b).includes('生'));assert.equal(g.cycleOf(a,b),g.cycleOf(b,a))
   assert(g.cycleOf(a,c).includes('克'))
   assert(g.theory(a,b).some(e=>e.relation_type==='五行相生'&&e.citation===data.sources.cycle))
 }
 const same=branches(g,'全蝎')[1].items.filter(i=>i.text==='蜈蚣')
 assert(same.length>=2&&same.every(i=>i.warning))
 assert(g.check(['全蝎','蜈蚣']).blocked)
 assert(!g.infer(['全蝎','蜈蚣']))
 const graph=layout(g,{center:'黄芪',layers:[true,true,false,false],relation:'五行相生',matches:null,ideas:[],page:0})
 assert(graph.lines.some(e=>e.type==='五行相生'))
})
test('同方共现按方去重，点击返回精确组成，不把炮制品和原药合并计数',()=>{
 const rows=g.occurrences('黄芪')
 assert.equal(rows.find(r=>r.peer==='当归').forms.length,6)
 assert(g.occurrences('当归').find(r=>r.peer==='黄芪').forms.some(f=>f.id==='f051'))
 for(const [herb] of g.byName){
   for(const {peer,forms} of g.occurrences(herb)){
     assert.deepEqual(forms,data.formulas.filter(f=>[herb,peer].every(n=>f.members.some(m=>m.herb===n))))
   }
 }
})
test('方证检索不拼接麻黄汤的不同条文，脉象未摘录时不补推',()=>{
 assert.equal(data.patterns.length,100)
 assert.equal(data.patterns.filter(p=>p.pulse.length).length,15)
 const p=g.patterns.get('f004')
 assert(passageMatch(p,['无汗','脉浮紧'],'麻黄汤'))
 assert(!passageMatch(p,['头痛','脉浮紧'],'麻黄汤'))
 assert(!passageMatch(p,['头痛','脉浮紧'],'麻黄汤|头痛'))
 assert(!passageMatch(p,['头痛'],'麻黄汤',true))
 assert(!passageMatch(g.patterns.get('f001'),[],'',true))
 assert.equal(g.patterns.get('f051').pulse.join('，'),'脉洪大而虚，重按全无')
 assert(!g.patterns.get('f060').symptoms.some(s=>s.includes('溏泄')))
})
test('扩充档案和饮片索引与原药、出处绑定，标准数据不参与推演',()=>{
 assert.equal(data.profiles.length,616)
 assert(g.profiles.get('黄芪').origin.includes('蒙古黄芪'))
 assert(data.standards.some(s=>s.name==='炒苦杏仁'&&s.herb==='苦杏仁'&&s.date.startsWith('2027')))
 assert.equal(g.byName.has('炒苦杏仁'),false)
 for(const change of [
  d=>d.patterns[0].id='gone', d=>d.patterns[3].passages[0].pulse=['虚构'],
  d=>d.patterns[0].url=d.patterns[1].url, d=>d.profiles[0].source='https://example.org/',
  d=>d.standards[0].herb='未录入', d=>d.standards[0].date='2026-02-31'
 ]){const d=structuredClone(data);change(d);assert.throws(()=>verify(d))}
})
test('CSV 或 JSON 的方证、药材档案可与扩展项合并',()=>{
 const source='https://example.org/test',name='测试药名'
 const x=merge(read('extensions'),'herbs',[{name,standard:'样例',source,evidence_level:'待核'}]).next
 const y=merge(x,'profiles',[{name,source,origin:'样例',indications:'词甲|词乙'}]).next
 assert.deepEqual(y.profiles[0].indications,['词甲','词乙'])
 const z=merge(y,'formulas',[{id:'testform',name:'测试',book:'测试书',locator:'一',url:source,evidence_level:'待核',herbs:[name]}]).next
 const r=merge(z,'patterns',[{id:'testform',symptoms:'词甲|词乙',source:'一',url:source}])
 assert.equal(r.next.patterns[0].symptoms.length,2)
})
