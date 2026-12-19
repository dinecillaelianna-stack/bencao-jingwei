export type Herb = {
 name:string; aliases:string[]; title:string; latin:string; no:number; supplement?:string
 nature:string; qi:string; flavor:string[]; channels:string[]
 action:string; category:string; toxicity:string; notes:string
 evidence_level:string; standard:string; source:string; reviewed:boolean
}
export type Member={herb:string;original:string;role:string;kind:string}
export type Formula={id:string;name:string;book:string;chapter:string;locator:string;url:string;mechanism:string;effect:string;roleURL:string;members:Member[];evidence_level:string}
export type Severity='禁忌'|'慎用'|'协同'|'制衡'
export type Edge={source_herb:string;target_herb:string;relation_type:string;severity:Severity;mechanism:string;citation:string}
export type Rules={
 groups:{type:string;left:string[];right:string[]}[]
 pregnant:Record<string,string[]>;controlled:string[];related:string[][];aliases:Record<string,string>
}
export type Passage={label:string;symptoms:string[];pulse:string[]}
export type Pattern={id:string;symptoms:string[];pulse:string[];passages?:Passage[];source:string;url:string}
export type Profile={name:string;origin:string;part:string;processing:string;indications:string[];caution:string;source:string}
export type Standard={name:string;herb:string;code:string;date:string;batch:string;url:string}
export type Data={standards:Standard[];patterns:Pattern[];profiles:Profile[];herbs:Herb[];formulas:Formula[];pairs:Edge[];sources:Record<string,string>;rules:Rules}
export type Idea={names:string[];path:string[];complement:string;risk:string;status:'未验证理论猜想';coverage:'基于当前语料未见记载'}
export const cycles=['木生火','火生土','土生金','金生水','水生木','木克土','土克水','水克火','火克金','金克木']
export const elements=['木','火','土','金','水']
export const flavors='酸苦甘辛咸淡涩'.split('')
export const organs='肝 胆 心 小肠 脾 胃 肺 大肠 肾 膀胱 心包 三焦'.split(' ')
const map:Record<string,string>={酸:'木',苦:'火',甘:'土',辛:'金',咸:'水',肝:'木',胆:'木',心:'火',小肠:'火',脾:'土',胃:'土',肺:'金',大肠:'金',肾:'水',膀胱:'水'}
export function derive(h:Herb){
 const raw=[...new Set([...h.flavor,...h.channels])]
 const score=elements.map((e,i)=>({element:e,reasons:raw.filter(t=>map[t]===e),i})).sort((a,b)=>b.reasons.length-a.reasons.length||a.i-b.i)
 const grouped=score.filter(p=>p.reasons.length)
 const top=grouped[0]?.reasons.length
 const second=grouped.find(p=>p.reasons.length!==top)?.reasons.length
 const primary=grouped.filter(p=>p.reasons.length===top).map(p=>p.element)
 const secondary=grouped.filter(p=>p.reasons.length===second).map(p=>p.element)
 const ignored=raw.filter(t=>!map[t])
 const up=/升阳|升提|升举|升清|发表|解表|发汗|疏风|散寒解表|透疹|宣肺|涌吐/.test(h.action)||['柴胡','升麻'].includes(h.name)
 const down=/清热|泻火|泻下|降|下气|利尿|利水|消食|止咳|平喘|平肝|收敛|固涩|通便/.test(h.action)||['牛膝','大黄'].includes(h.name)
 return {score,primary,secondary,ignored,main:primary[0]||'未定',movement:up&&down?'升降兼见':up?'升浮':down?'沉降':'待核实',trace:grouped.map(p=>p.reasons.join('、')+'→'+p.element).join('，')||'有效映射不足'}
}
export const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
export const pairKey=(a:string,b:string)=>a<b?a+'|'+b:b+'|'+a
export function pairsOf<T>(xs:T[]):[T,T][]{return xs.flatMap((x,i)=>xs.slice(i+1).map(y=>[x,y] as [T,T]))}
export const notice='本系统仅用于中医药知识图谱学习、检索与理论推演，猜想结果未经临床验证，严禁作为实际用药或处方依据。'
