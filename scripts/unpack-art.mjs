// 안드로이드 앱 빌드 전용: 잠근 그림 묶음(public/monster-art/pack.bin)을 풀어 dist/monster-art/arts.json 으로.
// 사용: node scripts/unpack-art.mjs <열쇠>   — 열쇠는 저장소에 두지 않는다. 결과는 dist(빌드 산출물)에만 생긴다.
import { createDecipheriv } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const key = Buffer.from(process.argv[2] ?? '', 'base64url')
if (key.length !== 32) throw new Error('열쇠가 필요하다')
const buf = readFileSync('public/monster-art/pack.bin')
const d = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12))
d.setAuthTag(buf.subarray(buf.length - 16))
const json = Buffer.concat([d.update(buf.subarray(12, buf.length - 16)), d.final()]).toString('utf8')
writeFileSync('dist/monster-art/arts.json', json)
console.log('그림', JSON.parse(json).length, '장')
