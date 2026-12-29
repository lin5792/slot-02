import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Capacitor } from '@capacitor/core'
import { useAppData } from './hooks'
import { routineOf } from './domain/fields'
import { getSettings, saveSettings } from './db/queries'
import { openPack, packKeyFromHash } from './monster/pack'
import { useToast } from './ui/common'
import { Collection } from './screens/simple/Collection'
import { Logo } from './screens/simple/icons'
import { RoutineQuiz } from './screens/simple/RoutineQuiz'
import { Settings } from './screens/simple/Settings'
import { Today } from './screens/simple/Today'

// 화면은 오늘 · 모음 · 설정 셋. 탭바 없이 오늘 화면 위쪽 버튼으로 오간다.
// 예전 화면(퀘스트·상점·스킬·하루·66일·주간)은 src/screens/ 에 남아 있지만 여기서 열지 않는다.
type Screen = 'today' | 'collection' | 'settings'

const initial = (): Screen => {
  const h = location.hash.slice(1)
  return h === 'collection' || h === 'monster' ? 'collection' : h === 'settings' ? 'settings' : 'today'
}

export default function App() {
  const data = useAppData()
  const toast = useToast()
  const [screen, setScreenState] = useState<Screen>(initial)
  const [splash, setSplash] = useState(true)
  const go = (s: Screen) => {
    setScreenState(s)
    history.replaceState(null, '', s === 'today' ? location.pathname : `#${s}`)
    window.scrollTo({ top: 0 })
  }
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({ onRegisterError: () => {} })

  useEffect(() => { const t = setTimeout(() => setSplash(false), 1350); return () => clearTimeout(t) }, [])

  // 안드로이드 앱·비공개 미리보기(VITE_BUNDLED_ART=1): 앱 안에 든 그림(monster-art/arts.json, 빌드할 때만 넣음)을 그림이 없을 때 넣는다
  useEffect(() => {
    if (!Capacitor.isNativePlatform() && import.meta.env.VITE_BUNDLED_ART !== '1') return
    getSettings()
      .then(async s => {
        if (s.monsterArts?.length) return
        const res = await fetch(import.meta.env.BASE_URL + 'monster-art/arts.json')
        const arts: unknown = res.ok ? await res.json() : null
        if (Array.isArray(arts) && arts.length && arts.every(a => typeof a === 'string')) await saveSettings({ monsterArts: arts })
      })
      .catch(() => {})
  }, [])

  // 그림 묶음 링크(#art=열쇠)로 열면 그림을 넣고, 열쇠는 주소에서 바로 지운다
  useEffect(() => {
    const key = packKeyFromHash(location.hash)
    if (!key) return
    history.replaceState(null, '', '#collection')
    setScreenState('collection')
    openPack(key)
      .then(arts => saveSettings({ monsterArts: arts }).then(() => toast(`그림 ${arts.length}장 넣음`)))
      .catch(() => toast('그림 묶음을 못 열었다'))
  }, [toast])

  if (splash || !data.loaded) {
    return (
      <div className="s-app">
        <div className="s-screen s-splash"><Logo /><b>한칸</b><small>HAN KAN</small></div>
      </div>
    )
  }

  // 루틴을 아직 안 골랐으면(처음 켰을 때, 또는 예전 버전에서 넘어왔을 때) 질문부터
  const needField = !routineOf(data.settings.field) || !data.habit

  return (
    <div className="s-app">
      {needRefresh && (
        <button className="s-update" onClick={() => updateServiceWorker(true)}>새 버전이 있어요 · 업데이트</button>
      )}
      {needField ? <RoutineQuiz today={data.today} onDone={() => go('today')} />
        : screen === 'collection' ? <Collection data={data} onBack={() => go('today')} />
        : screen === 'settings' ? <Settings data={data} onBack={() => go('today')} />
        : <Today data={data} goTo={go} />}
    </div>
  )
}
