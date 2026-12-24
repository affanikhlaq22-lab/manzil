'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const {spawn} = require('node:child_process')
const root = fs.realpathSync(path.join(__dirname,'dist'))
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff':'font/woff','.woff2':'font/woff2','.png':'image/png'}
Object.assign(types,{'.svg':'image/svg+xml','.pbf':'application/x-protobuf','.txt':'text/plain'})
const files = new Map()
function add(name) {
  const file = fs.realpathSync(path.join(root,name))
  const rel = path.relative(root,file)
  if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.statSync(file).isFile()) throw Error('Invalid asset')
  files.set('/'+name, {bytes:fs.readFileSync(file),type:types[path.extname(name)]})
}
add('index.html')
add('legacy/index.html')
for(const folder of ['assets','app','brand','geo']){
  for (const name of fs.readdirSync(path.join(root,folder))) {
    if (Object.hasOwn(types,path.extname(name))) add(folder+'/'+name)
  }
}
const host='127.0.0.1'
const server=http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  if (req.headers.host!==host+':'+server.address().port) return res.writeHead(403).end()
  if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405,{Allow:'GET, HEAD'}).end()
  const route=req.url.split('?')[0]
  const page=/^\/(?:crew\/?|organization\/?|admin\/?)?$/.test(route)
  const file=files.get(page?(route==='/'?'/index.html':'/legacy/index.html'):route)
  if(!file) return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':file.type,'Content-Length':file.bytes.length})
  res.end(req.method==='HEAD'?undefined:file.bytes)
})
let port=Number(process.env.PORT || 5173)
server.on('error',error=>{
  if (port && ['EADDRINUSE','EACCES'].includes(error.code)) {
    port=0
    server.listen(port,host)
  } else throw error
})
server.on('listening',()=>{
  const url='http://'+host+':'+server.address().port+'/'
  console.log(url)
  console.log('Manzil | Keep this window open. Press Ctrl+C to stop.')
  if(process.platform==='win32' && !process.argv.includes('--no-open')) {
    spawn(path.join(process.env.SystemRoot,'explorer.exe'),[url],{stdio:'ignore',detached:true})
      .on('error',()=>console.log('Open the address above in your browser.')).unref()
  }
})
server.listen(port,host)
