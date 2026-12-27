// 그림 묶음: public/monster-art/pack.bin 은 AES-GCM으로 잠근 그림 목록(data URL JSON)이다.
// 열쇠는 저장소에 없고, 마스터에게 준 링크의 #art=<열쇠> 에만 있다 (# 뒤는 서버로 가지 않는다).
// 파일 구조: iv(12바이트) + 암호문 + 태그(16바이트)

export const packKeyFromHash = (hash: string) => hash.match(/(?:^#|&)art=([\w-]{43})/)?.[1] ?? null

export async function openPack(keyB64url: string): Promise<string[]> {
  const raw = Uint8Array.from(atob(keyB64url.replace(/-/g, '+').replace(/_/g, '/') + '='), c => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
  const res = await fetch(import.meta.env.BASE_URL + 'monster-art/pack.bin', { cache: 'no-store' })
  if (!res.ok) throw new Error('그림 묶음을 못 받았다')
  const buf = new Uint8Array(await res.arrayBuffer())
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12))
  const arts: unknown = JSON.parse(new TextDecoder().decode(plain))
  if (!Array.isArray(arts) || !arts.every(a => typeof a === 'string' && a.startsWith('data:image/'))) throw new Error('그림 묶음이 이상하다')
  return arts
}
