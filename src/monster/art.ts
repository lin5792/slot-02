// 몬스터 그림은 이 파일 한 곳에서 정한다.
// 순서: 모습별 그림(ART) → 앱에서 고른 그림(설정의 monsterArt, 그 기기에만 저장) → 기본 임시 그림.
// ART에 '모습 이름': 'monster-art/파일' 을 더하면 public/ 에 넣은 파일이 웹에 공개 배포된다.
export const PLACEHOLDER = 'monster-art/placeholder.svg'
export const ART: Record<string, string> = {}

export const artFor = (formName: string, picked?: string) =>
  ART[formName] ? import.meta.env.BASE_URL + ART[formName] : picked ?? import.meta.env.BASE_URL + PLACEHOLDER

/** 고른 사진을 512px 안으로 줄여 data URL로 (기기 저장 용량을 아끼려고) */
export async function shrinkImage(file: File, max = 512): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c.toDataURL('image/png')
}
