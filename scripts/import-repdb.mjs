import { mkdir, rename, rm, writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'

const root=process.cwd()
const staging=path.join(root,'.repdb-import-staging')
const output=path.join(root,'public','data')
const base='https://huggingface.co/datasets/RepDB/exercise-dataset/resolve/main/'
const response=await fetch(base+'exercises.json?download=true')
if(!response.ok)throw Error('RepDB catalog download failed: HTTP '+response.status)
const source=await response.json()
if(!Array.isArray(source.exercises)||source.exercises.length!==source.count)throw Error('RepDB catalog count mismatch')
const exercises=source.exercises.map(e=>({
 id:e.id,name:e.name_en,category:e.category,force:e.force_type,mechanic:e.mechanic,difficulty:e.difficulty,
 equipment:e.equipment||'body weight',
 primary_muscles:e.primary_muscles?.length?e.primary_muscles:[e.body_part?.replaceAll('_',' ')||'full body'],
 secondary_muscles:e.secondary_muscles||[],instructions:e.instructions_en||[],tips:e.tips_en||[],met:e.met,tags:e.tags||[]
}))
const ids=new Set()
for(const e of exercises){
 if(!e.id||ids.has(e.id))throw Error('Missing or duplicate RepDB exercise id: '+e.id)
 ids.add(e.id)
 if(!e.name||!e.category||!e.force||!e.mechanic||!e.difficulty)throw Error('Missing required metadata: '+e.id)
 if(!Array.isArray(e.primary_muscles)||!e.primary_muscles.length)throw Error('No primary muscle after fallback: '+e.id)
 if(!e.instructions.length||!e.tips.length||!Number.isFinite(e.met))throw Error('Incomplete coaching data: '+e.id)
}
function dimensions(bytes){
 const chunk=bytes.toString('ascii',12,16)
 if(chunk==='VP8X')return [1+bytes.readUIntLE(24,3),1+bytes.readUIntLE(27,3)]
 if(chunk==='VP8 '&&bytes.toString('hex',23,26)==='9d012a')return [bytes.readUInt16LE(26)&0x3fff,bytes.readUInt16LE(28)&0x3fff]
 if(chunk==='VP8L'&&bytes[20]===0x2f)return [1+(((bytes[22]&0x3f)<<8)|bytes[21]),1+(((bytes[24]&0x0f)<<10)|(bytes[23]<<2)|((bytes[22]&0xc0)>>6))]
 throw Error('Unrecognized WebP encoding')
}
const files=[]
for(const e of source.exercises){
 const image=e.images?.flat
 if(!image)throw Error('Missing flat images for '+e.id)
 if(image.main)files.push([image.main,e.id+'-start.webp'],[image.main,e.id+'-peak.webp'])
 else if(image.start&&image.peak)files.push([image.start,e.id+'-start.webp'],[image.peak,e.id+'-peak.webp'])
 else throw Error('Missing pose pair for '+e.id)
}
await rm(staging,{recursive:true,force:true})
await mkdir(path.join(staging,'images'),{recursive:true})
const paths=[...new Set(files.map(([source])=>source))]
let cursor=0,completed=0
async function worker(){
 while(cursor<paths.length){
  const sourcePath=paths[cursor++]
  const res=await fetch(base+sourcePath.split('/').map(encodeURIComponent).join('/')+'?download=true')
  if(!res.ok)throw Error('Image download failed: '+sourcePath+' HTTP '+res.status)
  const bytes=Buffer.from(await res.arrayBuffer())
  if(bytes.length<32||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP')throw Error('Invalid WebP asset: '+sourcePath)
  const [width,height]=dimensions(bytes)
  if(width!==512||height!==512)throw Error('Expected 512x512 WebP: '+sourcePath+' ('+width+'x'+height+')')
  await writeFile(path.join(staging,'images',path.basename(sourcePath)),bytes)
  completed++
  if(completed%100===0)console.log('Fetched',completed,'of',paths.length,'unique images')
 }
}
await Promise.all(Array.from({length:12},worker))
for(const [sourcePath,targetName] of files){
 const sourceName=path.basename(sourcePath)
 await writeFile(path.join(staging,'images',targetName),await readFile(path.join(staging,'images',sourceName)))
}
const outputNames=new Set(files.map(([,name])=>name))
for(const sourcePath of paths){
 const sourceName=path.basename(sourcePath)
 if(!outputNames.has(sourceName))await rm(path.join(staging,'images',sourceName))
}
await writeFile(path.join(staging,'exercises.json'),JSON.stringify(exercises,null,2)+'\n')
await mkdir(output,{recursive:true})
await rename(path.join(staging,'exercises.json'),path.join(output,'exercises.json'))
await rm(path.join(output,'images'),{recursive:true,force:true})
await rename(path.join(staging,'images'),path.join(output,'images'))
await rm(staging,{recursive:true,force:true})
console.log(JSON.stringify({exercises:exercises.length,uniqueImages:paths.length,localFrames:files.length,source:'RepDB free dataset'},null,2))
