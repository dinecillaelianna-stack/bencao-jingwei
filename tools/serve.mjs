import http from 'node:http'
import fs from 'node:fs'
const port=Number(process.env.PORT||5173)
const server=http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)||!['/','/index.html'].includes(req.url.split('?')[0])){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
 return fs.createReadStream('dist/index.html').pipe(res)
})
function start(p){
 server.once('error',err=>{if(err.code==='EADDRINUSE'&&p<port+10)start(p+1);else throw err})
 server.listen(p,'127.0.0.1')
}
server.on('listening',()=>console.log('本草经纬  http://127.0.0.1:'+server.address().port+'/'))
start(port)
