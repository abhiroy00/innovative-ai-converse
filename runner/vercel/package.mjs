import {mkdirSync,copyFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const source=fileURLToPath(new URL('../../',import.meta.url))
const target=resolve(process.argv[2])
mkdirSync(target)
for(const dir of ['worker','worker/runner','worker/cloud'])mkdirSync(resolve(target,dir))
for(const file of ['runner/index.js','runner/vault.js','runner/package.json','runner/package-lock.json','cloud/common.js'])copyFileSync(resolve(source,file),resolve(target,'worker',file))
copyFileSync(resolve(source,'runner/vercel/vercel.json'),resolve(target,'vercel.json'))
copyFileSync(resolve(source,'runner/vercel/Dockerfile'),resolve(target,'worker/Dockerfile'))
