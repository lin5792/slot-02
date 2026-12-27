// 몬스터 그림은 이 파일 한 곳에서 정한다.
// 순서: 모습별 그림(ART) → 앱에서 고른 그림들(설정의 monsterArts, 그 기기에만 저장) → 기본 임시 그림.
// 고른 그림이 여러 장이면 개체(알에서 나온 종류, 정본 순서)마다 돌아가며 한 장씩. 같은 개체는 늘 같은 그림.
// ART에 '모습 이름': 'monster-art/파일' 을 더하면 public/ 에 넣은 파일이 웹에 공개 배포된다.
import { unzipSync } from 'fflate'

export const PLACEHOLDER = 'monster-art/placeholder.svg'
export const ART: Record<string, string> = {}

/** indIndex: 개체 순번 (graph.INDS) */
export const artFor = (formName: string, indIndex: number, picked: string[] = []) =>
  ART[formName] ? import.meta.env.BASE_URL + ART[formName]
    : picked.length ? picked[Math.max(0, indIndex) % picked.length]
    : import.meta.env.BASE_URL + PLACEHOLDER

const IMAGE = /\.(png|jpe?g|webp|gif)$/i

/** 고른 파일들(그림 또는 zip) → 줄인 그림 data URL, 파일 이름 순 */
export async function readPicked(files: File[]): Promise<string[]> {
  const items: { name: string; blob: Blob }[] = []
  for (const f of files) {
    if (/\.zip$/i.test(f.name)) {
      const entries = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: e => IMAGE.test(e.name) && !e.name.includes('__MACOSX') })
      for (const [name, bytes] of Object.entries(entries)) items.push({ name, blob: new Blob([bytes as Uint8Array<ArrayBuffer>]) })
    } else if (f.type.startsWith('image/') || IMAGE.test(f.name)) items.push({ name: f.name, blob: f })
  }
  items.sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  return Promise.all(items.map(i => shrinkImage(i.blob)))
}

/** 400px 안으로 줄여 data URL로 (기기 저장 용량을 아끼려고). webp를 못 만드는 브라우저는 png */
export async function shrinkImage(blob: Blob, max = 400): Promise<string> {
  const bmp = await createImageBitmap(blob)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c.toDataURL('image/webp', 0.85)
}
