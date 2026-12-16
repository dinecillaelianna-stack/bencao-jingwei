import test from 'node:test'
import assert from 'node:assert/strict'
import {read,verify,dataset} from '../tools/lib.mjs'
import {csv,merge} from '../tools/import.mjs'
import {pairsOf,derive,pairKey} from '../src/model.ts'
import {layout} from '../src/graph.ts'
const data=dataset(),g=verify(data)
test('目录、证据、配伍边与方剂引用完整，畸形样例拒绝',()=>{
 assert.equal(read('official').length,616)
 assert.equal(data.herbs.filter(h=>h.no).length,616);assert(data.formulas.length>=100)
 for(const key of ['herb','url','alias','rule']){
   const bad=structuredClone(data)
   if(key==='herb')bad.formulas[0].members[0].herb='不存在的条目'
   if(key==='url')bad.herbs[4].source='javascript:alert(1)'
   if(key==='alias')bad.herbs[0].aliases.push('甘草')
   if(key==='rule')bad.rules.groups[0].left.push('不存在的条目')
   assert.throws(()=>verify(bad))
 }
})
test('独立基准表 · DB4403/T 142 附录 C 含扩展品与倒序别名',()=>{
 const rows=[
 ['甘草 炙甘草','甘遂 大戟 京大戟 红大戟 海藻 芫花'],
 ['乌头 川乌 草乌 附子 制草乌 制川乌','川贝母 浙贝母 平贝母 伊贝母 湖北贝母 贝母 瓜蒌 瓜蒌子 瓜蒌皮 天花粉 半夏 白蔹 白及 清半夏 姜半夏 法半夏 炒瓜蒌子'],
 ['藜芦','人参 丹参 沙参 玄参 苦参 细辛 芍药 白芍 赤芍 南沙参 北沙参 西洋参 红参 党参 太子参 人参叶'],
 ['硫黄','朴硝 芒硝 玄明粉'],['水银','砒霜 砒石'],['狼毒','密陀僧'],['巴豆 巴豆霜','牵牛 牵牛子'],['丁香 母丁香','郁金'],['川乌 草乌 制川乌 制草乌','犀角'],['牙硝 芒硝 玄明粉','三棱'],['官桂 肉桂','石脂 赤石脂 白石脂'],['人参 红参 西洋参 人参叶','五灵脂']]
 let n=0
 rows.forEach(([left,right],i)=>{
   for(const a of left.split(' '))for(const b of right.split(' '))for(const pair of [[a,b],[b,a]]){
    const r=g.check(pair)
    assert(r.blocked&&r.hits.some(e=>e.relation_type===(i<3?'十八反':'十九畏')&&e.severity==='禁忌'),pair.join('/'))
    assert.equal(g.generate([...pair,'黄芪','白术']).length,0)
    n++
   }
 })
 console.log('独立正反向用例',n)
 for(const ns of [['生川乌','白芨'],['北芪','制附子','法夏'],['人蔘','灵脂'],['硫磺','朴消'],['国老','甘遂']])assert(g.check(ns).blocked)
})
test('药典中可辨识的不宜同用条款均命中，妊娠与毒性叠加',()=>{
 let n=0
 for(const h of data.herbs)for(const m of h.notes.matchAll(/不宜与([^。；]+?)同用/g))for(const other of m[1].split('、')){
   assert(g.check([h.name,other]).blocked,h.name+other);n++
 }
 assert(n>=50)
 assert(g.check(['麝香','茯苓'],true).blocked)
 assert(g.check(['砒霜','水银']).hits.some(e=>e.relation_type==='毒性叠加'))
 for(const [a,b] of pairsOf([...g.high]))assert(!g.allowed([a,b]))
 assert.throws(()=>g.check(['甘草','国老']))
 assert.throws(()=>g.check(['未识别药名','白术']))
})
test('同方子集、角色、异名、五行及候选保守查重',()=>{
 assert(g.check(['北芪','当归']).matches.some(f=>f.name==='当归补血汤'))
 assert(g.check(['桂枝','麻黄']).related.length+g.check(['桂枝','麻黄']).matches.length>0)
 for(const f of data.formulas)for(const [a,b] of pairsOf(f.members)){assert(!g.infer([a.herb,b.herb]));assert(!g.allowed([a.herb,b.herb,'黄芪']))}
 for(const p of data.pairs)assert(!g.infer([p.source_herb,p.target_herb]))
 const d=derive(g.byName.get('黄芪'))
 assert.deepEqual(d.primary,['土']);assert.deepEqual(d.secondary,['金'])
 assert.equal(derive({...g.byName.get('甘草'),flavor:['淡','涩'],channels:['三焦']}).main,'未定')
 assert(!g.infer(['黄芪','炙黄芪']))
})
test('穷举输出池全部二元与三元候选 · 独立集合验证每条输出',()=>{
 const excluded=new Set()
 for(const f of data.formulas)for(const [a,b] of pairsOf(f.members))excluded.add(pairKey(a.herb,b.herb))
 for(const p of g.edges)excluded.add(pairKey(p.source_herb,p.target_herb))
 const s=[...g.eligible]
 let count=0,out=0
 // 预先记录图谱中任一同方、药对或强冲突
 const ix=s.map(a=>s.map(b=>excluded.has(pairKey(a,b))))
 function run(ns,bad){
   count++
   const t=g.infer(ns)
   if(!t)return
   out++;assert(!bad);assert.equal(t.status,'未验证理论猜想');assert.equal(t.coverage,'基于当前语料未见记载');assert(t.risk&&t.path.length>=4&&t.complement)
 }
 for(let i=0;i<s.length;i++)for(let j=0;j<i;j++){
   run([s[i],s[j]],ix[i][j])
   for(let k=0;k<j;k++)run([s[i],s[j],s[k]],ix[i][j]||ix[j][k]||ix[i][k])
 }
 assert(out>0)
 for(const h of data.herbs)if(!g.eligible.has(h.name))assert(!g.infer([h.name,s[0]]))
 console.log('检验候选',count,'符合规则',out)
})
test('图层、关系、方剂引用及猜想图',()=>{
 const ideas=g.generate(['黄芪','儿茶'])
 assert(ideas.length&&ideas.some(t=>t.names.length===3))
 for(const layers of [[true,false,false,false],[false,true,false,false],[false,false,true,false],[false,false,false,true],[true,true,true,true]]){
   const a=layout(g,{center:'黄芪',layers,relation:'',matches:null,ideas,page:0})
   assert(a.lines.length)
   for(const l of a.lines)assert(a.nodes.has(l.a)&&a.nodes.has(l.b))
   if(layers[3])assert(a.lines.some(x=>x.idea))
 }
})
test('CSV、JSON 合并、去重、冲突回滚及禁配边',()=>{
 const ext=read('extensions')
 const rows=csv('name,aliases,standard,source,evidence_level\\r\\n"测试索引","别名甲|别名乙","版本,测试",https://example.org,A'.replaceAll('\\r','\r').replaceAll('\\n','\n'))
 const r=merge(ext,'herbs',rows)
 assert.equal(r.stats.added,1);assert.equal(merge(r.next,'herbs',rows).stats.skipped,1)
 assert.throws(()=>merge(r.next,'herbs',[{...rows[0],standard:'改'}]))
 const pair={source_herb:'北芪',target_herb:'儿茶',relation_type:'高等级',severity:'禁忌',mechanism:'单测拦截',citation:'https://example.org'}
 const g2=verify(dataset(merge(ext,'pairs',[pair]).next))
 assert(!g2.infer(['黄芪','儿茶']))
 assert.throws(()=>merge(ext,'pairs',[{...pair,severity:'协同'}]))
 assert.throws(()=>csv('a,b\n"x'))
 assert.equal(ext.herbs.some(h=>h.name==='测试索引'),false)
})
