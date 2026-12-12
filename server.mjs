import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import './build.mjs'
const port=Number(process.env.PORT)||5173
createServer(async(req,res)=>{
  if(req.url!=='/' && req.url!=='/SlotClub.html') return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':'text/html;charset=UTF-8','Cache-Control':'no-store'})
  res.end(await readFile('SlotClub.html'))
}).listen(port,'127.0.0.1',()=>console.log('SlotClub läuft unter http://127.0.0.1:'+port))
