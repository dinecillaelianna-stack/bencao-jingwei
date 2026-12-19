import fs from 'node:fs'
import ts from 'typescript'
import {dataset} from './lib.mjs'
// 无外部请求的单文件构建。只打包固定模块，所有导入内容按数据处理。
let js='const modules=Object.create(null);const require=(id)=>modules[id];\n'
for(const name of ['model','engine','graph','tree','app']){
 const source=fs.readFileSync('dist/'+name+'.js','utf8')
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 js+='(function(exports){\n'+code+'\n})(modules["./'+name+'.js"]={});\n'
}
const json=JSON.stringify(dataset()).replaceAll('<','\\u003c')
const page=fs.readFileSync('src/index.html','utf8').replace('/* STYLE */',()=>fs.readFileSync('src/style.css','utf8')+'\n'+fs.readFileSync('src/tree.css','utf8')).replace('/* DATA */',()=>json).replace('/* BUNDLE */',()=>js)
fs.writeFileSync('dist/index.html',page)
console.log('已生成 dist/index.html，支持直接双击打开')
