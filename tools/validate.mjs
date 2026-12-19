import {dataset,verify} from './lib.mjs'
const g=verify(dataset())
const {herbs,formulas,patterns,profiles}=g.data
console.log('档案',profiles.length,'方证',patterns.length,'含证候',patterns.filter(p=>p.symptoms.length).length,'含脉象',patterns.filter(p=>p.pulse.length).length,'分段',patterns.filter(p=>p.passages?.length).length)
const titles=herbs.filter(h=>h.no),complete=titles.filter(h=>h.qi!=='待核实'&&h.flavor.length&&h.channels.length&&h.action)
console.log('引用与来源格式通过',g.byName.size,'药名',g.byId.size,'方',g.edges.length,'条配伍与风险边',formulas.reduce((n,f)=>n+f.members.length,0),'条组成关联')
console.log('药典单列品名',titles.length,'四气五味归经功效均有值',complete.length,'可进入规则候选池',g.eligible.size)
console.log('字段待核',titles.filter(h=>!complete.includes(h)).map(h=>h.name).join('、'))
console.log('有篇目',formulas.filter(f=>f.chapter!=='待核实').length,'有角色来源',formulas.filter(f=>f.roleURL).length,'妊娠提示',g.preg.size,'毒性或重点排除',g.high.size)
