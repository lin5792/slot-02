// 모음·오늘 화면이 같이 쓰는 캐릭터 목록. 개체·찍은 별은 Monster에 저장돼 있고, 이름·그림은 여기서 계산한다.
import { useEffect, useMemo, useState } from 'react'
import type { AppData } from '../../hooks'
import { HATCH_RATES, SHINY_RATE, monsterPoints, EGG_EVERY_DAYS } from '../../domain/monster'
import { diffDays } from '../../domain/time'
import type { Monster } from '../../domain/types'
import { artFor } from '../../monster/art'
import { loadGraph, type Graph, type Rarity } from '../../monster/graph'
import { allocOf, bodyOf } from '../../monster/play'

export interface Character { m: Monster; no: number; name: string; art: string; days: number }

export function useGraph(): Graph | null {
  const [g, setG] = useState<Graph | null>(null)
  useEffect(() => { loadGraph().then(setG) }, [])
  return g
}

export function useCharacters(data: AppData) {
  const g = useGraph()
  const pts = useMemo(() => monsterPoints(data.logs, data.skillTests, data.today), [data.logs, data.skillTests, data.today])
  const list = useMemo<Character[]>(() => {
    if (!g) return []
    return data.monsters
      .filter(m => g.INDS.some(i => i.name === m.ind))
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((m, k) => {
        const ii = g.INDS.findIndex(i => i.name === m.ind)
        const name = bodyOf(g, allocOf(g, m)).nm ?? m.ind
        return { m, no: k + 1, name, art: artFor(name, ii, data.settings.monsterArts), days: diffDays(m.hatchedOn, data.today) + 1 }
      })
  }, [g, data.monsters, data.settings.monsterArts, data.today])
  const featured = list.find(c => c.m.id === data.settings.featured) ?? list[list.length - 1]
  /** 아직 캐릭터가 없을 때 오늘 화면에 세울 그림 */
  const fallbackArt = artFor('', 0, data.settings.monsterArts)
  const gifts = Math.max(0, pts.eggs - data.monsters.length)
  /** 다음 선물까지 남은 기록일 */
  const toNextGift = EGG_EVERY_DAYS - (pts.days % EGG_EVERY_DAYS)
  return { g, list, featured, fallbackArt, gifts, toNextGift }
}

const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296

/** 새 캐릭터 하나 (확률은 domain/monster.ts) */
export function drawCharacter(g: Graph): { ind: string; shiny: boolean } {
  let r = rand(), rar: Rarity = '아주 희귀'
  for (const [k, p] of Object.entries(HATCH_RATES) as [Rarity, number][]) { if (r < p) { rar = k; break } r -= p }
  const pool = g.INDS.filter(i => i.rar === rar)
  return { ind: pool[Math.floor(rand() * pool.length)].name, shiny: rand() < SHINY_RATE }
}
