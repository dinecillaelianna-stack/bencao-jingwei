// 仅处理已校验的本地 OpenPhar 快照。只提取检索字段，不复制全文、剂量或制法。
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const read=x=>JSON.parse(fs.readFileSync('data/'+x+'.json','utf8'))
const titles=read('official'), rules=read('rules'), formulas=read('formulas'), src=read('sources')
const bytes=fs.readFileSync(process.argv[2] || '../work/chp-2025.jsonld')
const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
if(blob!=='5de143e7737bf38a088b83da740709dc00cd081a')throw Error('快照变更，请重新核对目录及提取器')
const docs=JSON.parse(bytes)['@graph']
const info=new Map(docs.map(x=>[Number(x['@id'].split('/').pop()),x]))
const aliasFor=name=>Object.keys(rules.aliases).filter(k=>rules.aliases[k]===name)
const core=titles.map((title,i)=>{
 const name=title.split('（')[0], doc=info.get(i+1)
 if(doc.prefLabel.zh!==title||doc.edition!=='ChP-2025')throw Error('品名或版本不符 '+title)
 const get=k=>doc.sections.find(p=>p.name===k)?.text?.trim()||''
 const nature=(get('性味与归经')||get('性味')).split('中医：').at(-1).trim(), notes=[get('注意'),get('禁忌')].filter(Boolean).join(' ')
 const raw=get('功能与主治').split('中医：').at(-1).trim()
 const action=raw.split(/[。；\n]|用于|用治/)[0].trim()||get('用途').split('。')[0]
 const qi=nature.match(/[寒热温凉平]/)?.[0]||'待核实'
 const flavor=[...new Set(nature.split(/[。；归]/)[0].match(/[酸苦甘辛咸淡涩]/g)||[])]
 const channels=[...new Set((nature.includes('经')?nature.slice(Math.max(0,nature.indexOf('归'))):'').match(/心包|三焦|大肠|小肠|膀胱|[肝胆心脾胃肺肾]/g)||[])]
 const toxic=nature.match(/大毒|小毒|有毒/)?.[0]||'未标明'
 const aliases=[...new Set([...aliasFor(name),...(title.match(/（(.+?)）/)?.slice(1)||[])])]
 if(!get('功能与主治')&&get('用途'))console.log(name,'仅有用途，保留待核标记')
 return {name,aliases,latin:doc.prefLabel.la,title,qi,flavor,channels,nature,action:raw?action:'',category:raw?action.split(/[，、,；]/)[0]:'待核实',toxicity:toxic,notes,
   evidence_level:'B · 公开转录',standard:'中国药典 2025 年版一部 · '+title,source:src.open+'monographs/'+(i+1)+'/',no:i+1,
   reviewed:false}
})
// 原快照缺项。补录来源独立展示，不计为原转录内容。
Object.assign(core.find(h=>h.name==='大黄'),{
  qi:'寒',flavor:['苦'],channels:['肝','脾','心包','胃','大肠'],nature:'苦，寒。归肝、脾、心包、胃、大肠经。',
  action:'泻热通便，凉血解毒，逐瘀通经',category:'泻下药',notes:'孕妇慎用。',
  evidence_level:'B · 性味归经、功效及注意补自香港理工大学',supplement:'https://herbaltcm.sn.polyu.edu.hk/sc/herbal/rhubarb'})
Object.assign(core.find(h=>h.name==='苦杏仁'),{
  action:'降气止咳平喘，润肠通便',category:'降气止咳平喘',evidence_level:'B · 功效补自香港浸会大学',
  supplement:'https://sys01.lib.hkbu.edu.hk/cmed/mmid/detail.php?pid=B00216'})
const listed=new Set(core.map(h=>h.name))
const fm=new Set(formulas.flatMap(f=>f.members.map(m=>m.herb)))
const extra=[...new Set([...fm,...rules.groups.flatMap(g=>g.left.concat(g.right)),...rules.related.flat(),...rules.controlled,...Object.values(rules.pregnant).flat(),...Object.values(rules.aliases)])].filter(n=>!listed.has(n))
const stub=extra.map(name=>({name,title:name,aliases:aliasFor(name),nature:'',qi:'待核实',flavor:[],channels:[],action:'',category:'待核实',toxicity:'待核实',notes:'',latin:'',no:0,reviewed:false,
 evidence_level:'C · 仅索引',standard:fm.has(name)?'经典名方目录 · 原名或辅料':'规范索引或项目扩展词 · 基原待核实',source:fm.has(name)?src.classic:src.db}))
fs.writeFileSync('data/herbs.json','[\n'+[...core,...stub].map(x=>JSON.stringify(x)).join(',\n')+'\n]\n')
console.log(core.length,'个药典品名，',stub.length,'个补充词。')
for(const h of core.filter(h=>!h.channels.length||!h.flavor.length||!h.action||h.qi==='待核实'||h.nature.length>45||h.action.length>65||h.notes.length>125))
 console.log(h.name,h.nature.slice(0,70),h.action.slice(0,25),h.notes.length)
console.log('别名冲突',core.flatMap(x=>x.aliases.filter(a=>listed.has(a))))
