import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {read,dataset,verify} from './lib.mjs'
import {normalize,pairKey} from '../src/model.ts'

// RFC 4180 风格。支持 UTF-8 BOM、带引号的逗号、双引号与跨行字段。
export function csv(input){
 const table=[];let row=[],field='',quoted=false,closed=false
 for(let i=0;i<=input.length;i++){
   const c=input[i]??'\n'
   if(quoted){if(c!=='"')field+=c;else if(input[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true};continue}
   if(c===','||c==='\r'||c==='\n'){
     row.push(field.trim());field='';closed=false
     if(c!==','){if(row.some(Boolean))table.push(row);row=[];if(c==='\r'&&input[i+1]==='\n')i++}
   }else if(c==='"'&&!field&&!closed)quoted=true
   else if(closed||c==='"')throw Error('CSV 引号错误')
   else field+=c
 }
 if(quoted)throw Error('CSV 引号未闭合')
 const headers=table.shift()
 if(!headers||headers.includes('')||new Set(headers).size!==headers.length)throw Error('CSV 表头为空或重复')
 return table.map((r,i)=>{if(r.length!==headers.length)throw Error('CSV 行宽异常 '+(i+2));return Object.fromEntries(headers.map((h,j)=>[h,r[j]]))})
}
const arr=v=>Array.isArray(v)?v:v?String(v).split(/[|、]/).map(x=>x.trim()).filter(Boolean):[]
const identity=(kind,r)=>['herbs','profiles'].includes(kind)?normalize(r.name):['formulas','patterns'].includes(kind)?r.id:pairKey(r.source_herb,r.target_herb)+'|'+r.relation_type
export function merge(ext,kind,rows,replace=false){
 if(!['herbs','pairs','formulas','profiles','patterns'].includes(kind)||!Array.isArray(rows)||!rows.length)throw Error('需要 herbs / formulas / pairs / profiles / patterns 和非空数组')
 const next=structuredClone(ext),base=read(kind)
 next[kind]??=[]
 const names=new Map(dataset(ext).herbs.flatMap(h=>[h.name,...h.aliases].map(a=>[normalize(a),h.name])))
 const canon=s=>names.get(normalize(s))??s
 const stats={added:0,skipped:0,updated:0},seen=new Set()
 for(const entry of rows){
   const r=structuredClone(entry)
   if(kind==='herbs'){
     for(const k of ['aliases','channels','flavor'])r[k]=arr(r[k])
     Object.assign(r,{title:r.title||r.name,latin:r.latin||'',qi:r.qi||'待核实',nature:r.nature||'',action:r.action||'',notes:r.notes||'',category:r.category||r.action?.split(/[，、]/)[0]||'待核实',toxicity:r.toxicity||'待核实',no:0,reviewed:false})
     if(names.has(normalize(r.name))&&canon(r.name)!==r.name)throw Error('命中既有别名，请人工对照 '+r.name)
   }else if(kind==='formulas'){
     const members=r.members??r.herbs
     Object.assign(r,{mechanism:r.mechanism||'待核实',effect:r.effect||'待核实',chapter:r.chapter||'待核实',roleURL:r.roleURL||''})
     r.members=arr(members).map(m=>typeof m==='string'?{herb:canon(m),original:m,kind:'原方',role:'待核实'}:{herb:canon(m.herb),original:m.original||m.herb,kind:m.kind||'原方',role:m.role||'待核实'})
     delete r.herbs
   }else if(kind==='profiles'){
     r.name=canon(r.name)
     r.indications=arr(r.indications)
     for(const k of ['origin','part','processing','caution'])r[k]??=''
   }else if(kind==='patterns'){
     r.symptoms=arr(r.symptoms);r.pulse=arr(r.pulse)
     if(typeof r.passages==='string')r.passages=r.passages?JSON.parse(r.passages):undefined
   }else{
     r.source_herb=canon(r.source_herb);r.target_herb=canon(r.target_herb)
   }
   const id=identity(kind,r)
   if(seen.has(id))throw Error('本批 ID 重复 '+id)
   seen.add(id)
   const locked=base.find(j=>identity(kind,j)===id)
   if(locked){
     if(JSON.stringify(r)===JSON.stringify(locked)){stats.skipped++;continue}
     throw Error('冲突，种子只读，请核实后另存版本 '+id)
   }
   const index=next[kind].findIndex(j=>identity(kind,j)===id)
   if(index<0){next[kind].push(r);stats.added++}
   else if(JSON.stringify(next[kind][index])===JSON.stringify(r))stats.skipped++
   else if(replace){next[kind][index]=r;stats.updated++}
   else throw Error('扩展记录冲突 '+id+'，如已核实可加 --replace')
 }
 verify(dataset(next));return {next,stats}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [kind,file,...args]=process.argv.slice(2)
 if(!file||args.some(a=>!['--replace','--dry-run'].includes(a)))throw Error('npm run import -- herbs|formulas|pairs|profiles|patterns 文件.json或.csv [--dry-run] [--replace]')
 const input=fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')
 const records=/\.csv$/i.test(file)?csv(input):JSON.parse(input)
 const {next,stats}=merge(read('extensions'),kind,records,args.includes('--replace'))
 console.log(stats)
 if(args.includes('--dry-run'))console.log('仅预检，未写入')
 else if(stats.added+stats.updated>0){
   const file='data/extensions.json',tmp=file+'.'+process.pid+'.tmp'
   fs.writeFileSync(tmp,JSON.stringify(next,null,2)+'\n',{flag:'wx'})
   fs.copyFileSync(file,file+'.'+Date.now()+'.bak',fs.constants.COPYFILE_EXCL)
   fs.renameSync(tmp,file)
   console.log('已原子更新扩展库，重新运行 npm run dev 或 npm run build')
 }
}
