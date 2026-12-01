import { useCallback, useEffect, useState } from 'react'
import MainMenu from './components/MainMenu.jsx'
import LevelSelect from './components/LevelSelect.jsx'
import GameScreen from './components/GameScreen.jsx'
import { loadSave, storeSave, resetProgress, DEFAULT_SAVE } from './game/config.js'
import { audio } from './game/audio.js'

export default function App() {
  const [save, setSave] = useState(() => loadSave())
  const [screen, setScreen] = useState('menu')
  const [levelId, setLevelId] = useState(1)

  // единственный источник правды — localStorage
  const updateSave = useCallback((patchOrFn) => {
    setSave((prev) => {
      const patch = typeof patchOrFn === 'function' ? patchOrFn(prev) : patchOrFn
      const next = { ...prev, ...patch }
      storeSave(next)
      return next
    })
  }, [])

  useEffect(() => {
    audio.setEnabled(save.sound)
  }, [save.sound])

  const handleToggleSound = useCallback(() => {
    audio.unlock()
    updateSave((s) => ({ sound: !s.sound }))
  }, [updateSave])

  const handleReset = useCallback(() => {
    const fresh = resetProgress()
    setSave({ ...DEFAULT_SAVE, ...fresh })
    setScreen('menu')
  }, [])

  const handleBankWin = useCallback((id, stars, goldEarned) => {
    updateSave((s) => ({
      gold: s.gold + goldEarned,
      stars: { ...s.stars, [id]: Math.max(s.stars[id] || 0, stars) },
    }))
  }, [updateSave])

  const handleBankLose = useCallback((medals) => {
    if (medals > 0) updateSave((s) => ({ gold: s.gold + medals * 50 }))
  }, [updateSave])

  return (
    <div className="h-full w-full overflow-hidden bg-[#083344]">
      {screen === 'menu' && (
        <MainMenu
          save={save}
          onPlay={() => { audio.unlock(); audio.play('menu', 0.8); setScreen('levels') }}
          onSelectDifficulty={(d) => { audio.unlock(); audio.play('menu', 0.7); updateSave({ difficulty: d }) }}
          onToggleSound={handleToggleSound}
          onReset={handleReset}
        />
      )}
      {screen === 'levels' && (
        <LevelSelect
          save={save}
          onBack={() => { audio.play('menuBack', 0.7); setScreen('menu') }}
          onPick={(id) => { audio.play('menu', 0.9); setLevelId(id); setScreen('game') }}
        />
      )}
      {screen === 'game' && (
        <GameScreen
          levelId={levelId}
          save={save}
          onUpdateSave={updateSave}
          onExit={() => { audio.play('menuBack', 0.7); setScreen('levels') }}
          onBankWin={handleBankWin}
          onBankLose={handleBankLose}
          onNextLevel={(nextId) => { audio.play('menu', 0.8); setLevelId(nextId) }}
        />
      )}
    </div>
  )
}
