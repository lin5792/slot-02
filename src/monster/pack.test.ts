import { afterEach, describe, expect, it, vi } from 'vitest'
import { openPack, packKeyFromHash } from './pack'

const b64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

async function makePack(arts: string[]) {
  const raw = crypto.getRandomValues(new Uint8Array(32)), iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt'])
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(arts))))
  const bin = new Uint8Array(12 + ct.length)
  bin.set(iv); bin.set(ct, 12)
  return { key: b64url(raw), bin }
}

afterEach(() => vi.unstubAllGlobals())

describe('그림 묶음', () => {
  it('주소의 #art=열쇠만 읽는다', () => {
    const k = 'a'.repeat(43)
    expect(packKeyFromHash(`#art=${k}`)).toBe(k)
    expect(packKeyFromHash('#monster')).toBeNull()
    expect(packKeyFromHash('#art=짧음')).toBeNull()
  })
  it('맞는 열쇠면 그림 목록, 틀린 열쇠면 실패', async () => {
    const { key, bin } = await makePack(['data:image/webp;base64,AAAA', 'data:image/webp;base64,BBBB'])
    vi.stubGlobal('fetch', async () => new Response(bin))
    expect(await openPack(key)).toHaveLength(2)
    const other = await makePack([])
    await expect(openPack(other.key)).rejects.toThrow()
  })
})
