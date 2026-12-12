import {build} from 'esbuild'
import {readFile, writeFile, mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'

export async function bundle() {
  const code=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2021',minify:true,write:false,legalComments:'inline'})
  let html=await readFile('src/page.html','utf8')
  for(const pkg of ['three','cannon-es','@fontsource/barlow','@fontsource/barlow-condensed']){
    const licence=await readFile('node_modules/'+pkg+'/LICENSE','utf8')
    html=html.replace('</head>',()=>'<!-- '+pkg+'\n'+licence.replaceAll('--','‐‐')+' -->\n</head>')
  }
  const css=await readFile('src/style.css','utf8')
  let fonts=''
  for(const [family,weight,style] of [['barlow',500,'normal'],['barlow',700,'normal'],['barlow-condensed',700,'normal'],['barlow-condensed',800,'italic'],['barlow-condensed',900,'italic']]){
    const data=await readFile('node_modules/@fontsource/'+family+'/files/'+family+'-latin-'+weight+'-'+style+'.woff2')
    fonts+='@font-face{font-family:'+family+';font-weight:'+weight+';font-style:'+style+';src:url(data:font/woff2;base64,'+data.toString('base64')+') format("woff2")}'
  }
  html=html.replace('<!--styles-->',()=>'<style>'+fonts+css+'</style>')
  const script=code.outputFiles[0].text.replaceAll('</script','<\\/script').replaceAll('\r\n','\n')
  const hash=createHash('sha256').update(script).digest('base64')
  html=html.replace('<!--code-->',()=>'<script>'+script+'</script>')
  html=html.replace('<!--script-hash-->',()=>hash)
  await mkdir('docs',{recursive:true})
  await writeFile('docs/index.html',html)
  await writeFile('SlotClub.html',html)
  return html
}
await bundle()
