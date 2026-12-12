import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownUp, Check, Copy, Crown, Dices, Expand, History, Moon, Plus, RotateCcw, Settings2, Shuffle, Sun, Trophy, Volume2, VolumeX, X } from 'lucide-react'
import { chooseWinners, shuffled } from './lib/random'

type Mode = 'duck' | 'horse' | 'ski' | 'christmas' | 'hero' | 'fantasy'
type Person = { id: string; name: string }
type Result = { id: string; name: string; mode: Mode; date: number; winners?: Person[] }
const starter = ['Alex', 'Rainee', 'David', 'Sarah', 'Michael', 'Emma']
const previousStarter = ['Alex', 'Kha', 'David', 'Sarah', 'Michael', 'Emma']
const makeId = () => Math.random().toString(36).slice(2, 10)
const read = <T,>(key: string, fallback: T): T => { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback } catch { return fallback } }
const modes: { id: Mode; name: string; emoji: string; detail: string; color: string }[] = [
  { id: 'duck', name: 'Duck race', emoji: '🦆', detail: 'Waddle your way to victory', color: '#d9ec69' },
  { id: 'horse', name: 'Horse race', emoji: '🐎', detail: 'A gallop to the finish line', color: '#f2b77f' },
  { id: 'ski', name: 'Ski race', emoji: '⛷️', detail: 'Fast lanes, fresh powder', color: '#a9d8ed' },
  { id: 'christmas', name: 'Christmas race', emoji: '🎄', detail: 'A festive dash through the snow', color: '#d8eee0' },
  { id: 'hero', name: 'Superhero race', emoji: '🦸', detail: 'Comic-book speed showdown', color: '#f5d16f' },
  { id: 'fantasy', name: 'Fantasy race', emoji: '🐉', detail: 'A magical race to the finish', color: '#d8c9f2' },
]
const characters: Record<Mode, string[]> = {
  duck: ['🦆','🐥','🐤','🪿','🐧','🐸','🐢','🦩'],
  horse: ['🐎','🐴','🦄','🫏','🦌','🐪','🦓','🐮'],
  ski: ['⛷️','🏂','⛷️','🏂','⛷️','🏂','⛷️','🏂'],
  christmas: ['🎅','🦌','🤶','🧝','🎁','⛄','🛷','🧑‍🎄'],
  hero: ['🦸','🦹','🦸‍♀️','🦸‍♂️','🤖','⚡','🛡️','🦾'],
  fantasy: ['🐉','🧙','🧚','🦄','🧝','🐲','🧞','🧜'],
}
type RacerTuning = { pace: number; phase: number; surgeAt: number; surge: number; wobble: number }
const makeRaceTuning = (): RacerTuning => ({ pace: .88 + Math.random() * .25, phase: Math.random() * Math.PI * 2, surgeAt: .2 + Math.random() * .68, surge: .045 + Math.random() * .12, wobble: .025 + Math.random() * .035 })
const racePosition = (progress: number, tuning: RacerTuning, finishRank: number, totalRacers: number) => {
  const p = Math.max(0, Math.min(progress, 1))
  const surge = Math.exp(-Math.pow((p - tuning.surgeAt) / .105, 2)) * tuning.surge
  const wave = Math.sin(p * 10 + tuning.phase) * tuning.wobble * Math.sin(Math.PI * p)
  const pace = p * (.79 * tuning.pace)
  const midRace = Math.max(.015, Math.min(.94, .025 + pace + surge + wave))
  // In the final quarter, every racer converges smoothly to the preselected finish order.
  const finishPosition = .985 - (finishRank / Math.max(totalRacers, 1)) * .9
  const sprint = Math.max(0, Math.min(1, (p - .72) / .28))
  const easedSprint = sprint * sprint * (3 - 2 * sprint)
  return midRace * (1 - easedSprint) + finishPosition * easedSprint
}

export default function App() {
  const [people, setPeople] = useState<Person[]>(() => {
    const saved = read<Person[] | null>('rp-people', null)
    if (!saved) return starter.map(name => ({ id: makeId(), name }))
    const isOldDefault = saved.length === previousStarter.length && saved.every((person, index) => person.name === previousStarter[index])
    return isOldDefault ? starter.map((name, index) => ({ ...saved[index], name })) : saved
  })
  const [mode, setMode] = useState<Mode>(() => { const saved = read<Mode>('rp-mode', 'duck'); return modes.some(m => m.id === saved) ? saved : 'duck' })
  const [theme, setTheme] = useState<'light'|'dark'>(() => read('rp-theme', 'light'))
  const [results, setResults] = useState<Result[]>(() => read('rp-results', []))
  const [winners, setWinners] = useState<Person[]>([])
  const [winnerCount, setWinnerCount] = useState(() => read('rp-winner-count', 1))
  const [running, setRunning] = useState(false)
  const [presentation, setPresentation] = useState(false)
  const [sound, setSound] = useState(false)
  const [excludeWinner, setExcludeWinner] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [duration, setDuration] = useState(8)
  const [laneOrder, setLaneOrder] = useState<Person[]>(() => people)
  const [progress, setProgress] = useState(0)
  const [racePositions, setRacePositions] = useState<Record<string, number>>({})
  const raceTuning = useRef<Record<string, RacerTuning>>({})
  const timer = useRef<number | undefined>(undefined)
  const raceSoundTimer = useRef<number | undefined>(undefined)
  const raceAudio = useRef<AudioContext | null>(null)
  const soundRef = useRef(sound)
  useEffect(() => { soundRef.current = sound }, [sound])
  const available = useMemo(() => excludeWinner && results[0] ? people.filter(p => !(results[0].winners?.some(w => w.id === p.id) ?? results[0].id === p.id)) : people, [people, excludeWinner, results])
  const selectedMode = modes.find(m => m.id === mode)!
  const effectiveWinnerCount = Math.min(Math.max(1, winnerCount), available.length)
  const rankById = useMemo(() => {
    const ranked = [...laneOrder].sort((a, b) => (racePositions[b.id] ?? 0) - (racePositions[a.id] ?? 0))
    return new Map(ranked.map((person, index) => [person.id, index + 1]))
  }, [laneOrder, racePositions])
  useEffect(() => { localStorage.setItem('rp-people', JSON.stringify(people)) }, [people])
  useEffect(() => { localStorage.setItem('rp-mode', JSON.stringify(mode)) }, [mode])
  useEffect(() => { localStorage.setItem('rp-winner-count', JSON.stringify(winnerCount)) }, [winnerCount])
  useEffect(() => { localStorage.setItem('rp-theme', JSON.stringify(theme)); document.documentElement.dataset.theme = theme }, [theme])
  useEffect(() => { localStorage.setItem('rp-results', JSON.stringify(results.slice(0, 12))) }, [results])
  useEffect(() => () => { if (timer.current) window.clearInterval(timer.current) }, [])

  const stopRaceSound = () => {
    if (raceSoundTimer.current !== undefined) window.clearInterval(raceSoundTimer.current)
    raceSoundTimer.current = undefined
    if (raceAudio.current && raceAudio.current.state !== 'closed') void raceAudio.current.close()
    raceAudio.current = null
  }
  const startRaceSound = () => {
    stopRaceSound()
    try {
      const ctx = new AudioContext()
      raceAudio.current = ctx
      void ctx.resume()
      let step = 0
      const melody = [659, 784, 988, 784, 587, 659, 784, 1047, 659, 784, 988, 1175, 784, 659, 587, 784]
      const noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * .18), ctx.sampleRate)
      const noiseData = noiseBuffer.getChannelData(0)
      for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1
      const tone = (frequency: number, duration: number, volume: number, type: OscillatorType = 'square', endFrequency?: number) => {
        const now = ctx.currentTime
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(frequency, now)
        if (endFrequency) osc.frequency.exponentialRampToValueAtTime(endFrequency, now + duration)
        gain.gain.setValueAtTime(.0001, now)
        gain.gain.exponentialRampToValueAtTime(volume, now + .012)
        gain.gain.exponentialRampToValueAtTime(.0001, now + duration)
        osc.connect(gain); gain.connect(ctx.destination)
        osc.start(now); osc.stop(now + duration + .02)
      }
      const noiseHit = (volume: number, duration: number, cutoff: number) => {
        const now = ctx.currentTime
        const source = ctx.createBufferSource()
        const filter = ctx.createBiquadFilter()
        const gain = ctx.createGain()
        source.buffer = noiseBuffer
        filter.type = 'highpass'; filter.frequency.value = cutoff
        gain.gain.setValueAtTime(volume, now)
        gain.gain.exponentialRampToValueAtTime(.0001, now + duration)
        source.connect(filter); filter.connect(gain); gain.connect(ctx.destination)
        source.start(now); source.stop(now + duration)
      }
      const pulse = () => {
        if (ctx.state !== 'running') return
        const current = step % 16
        if (current === 0 || current === 8) tone(125, .16, .16, 'sine', 42)
        if (current === 4 || current === 12) noiseHit(.075, .11, 1100)
        if (current % 2 === 0) noiseHit(.018, .035, 7000)
        if (current % 2 === 0) tone(melody[current], .16, .027, 'square')
        if (current === 0 || current === 8) tone(current === 0 ? 110 : 146.8, .3, .045, 'triangle')
        step++
      }
      pulse()
      raceSoundTimer.current = window.setInterval(pulse, 215)
    } catch { /* Sound is optional and may be blocked by the browser. */ }
  }
  useEffect(() => () => stopRaceSound(), [])
  const start = () => {
    if (available.length < 1 || running) return
    const selected = chooseWinners(available, effectiveWinnerCount)
    // The finish order is fixed fairly at race start, but is hidden by the live simulation until the final sprint.
    const finishOrder = [...selected, ...shuffled(available.filter(person => !selected.some(w => w.id === person.id)))]
    const finishRankById = new Map(finishOrder.map((person, index) => [person.id, index]))
    const result: Result = { ...selected[0], mode, date: Date.now(), winners: finishOrder.slice(0, effectiveWinnerCount) }
    const shuffledLineup = shuffled(available)
    raceTuning.current = Object.fromEntries(shuffledLineup.map(person => [person.id, makeRaceTuning()]))
    setWinners(finishOrder.slice(0, effectiveWinnerCount))
    setRacePositions(Object.fromEntries(shuffledLineup.map(person => [person.id, .015 + Math.random() * .018])))
    setLaneOrder(shuffledLineup)
    setProgress(0)
    setRunning(true)
    if (sound) startRaceSound()
    setPresentation(true)
    const started = Date.now()
    timer.current = window.setInterval(() => {
      const p = Math.min((Date.now() - started) / (duration * 1000), 1)
      setProgress(p)
      setRacePositions(Object.fromEntries(shuffledLineup.map(person => [person.id, racePosition(p, raceTuning.current[person.id], finishRankById.get(person.id) ?? shuffledLineup.length, shuffledLineup.length)])))
      if (p >= 1) {
        if (timer.current) window.clearInterval(timer.current)
        setRunning(false)
        stopRaceSound()
        setResults(prev => [result, ...prev].slice(0, 12))
        if (soundRef.current) playFinish()
      }
    }, 40)
  }
  const playFinish = () => {
    try {
      const ctx = new AudioContext()
      ;[523, 659, 784].forEach((freq, i) => { const osc = ctx.createOscillator(); const gain = ctx.createGain(); osc.frequency.value = freq; osc.connect(gain); gain.connect(ctx.destination); const t = ctx.currentTime + i * .13; gain.gain.setValueAtTime(.0001,t); gain.gain.exponentialRampToValueAtTime(.12,t+.03); gain.gain.exponentialRampToValueAtTime(.0001,t+.28); osc.start(t); osc.stop(t+.3) })
      window.setTimeout(() => void ctx.close(), 900)
    } catch { /* Audio is optional. */ }
  }
  const reset = () => { if (timer.current) window.clearInterval(timer.current); stopRaceSound(); setRunning(false); setProgress(0); setWinners([]); setRacePositions({}); raceTuning.current = {}; setPresentation(false) }
  const updateDraft = (value: string) => setDraft(value)
  const applyPeople = (nextPeople: Person[]) => {
    if (timer.current) window.clearInterval(timer.current)
    timer.current = undefined
    stopRaceSound()
    setRunning(false)
    setPeople(nextPeople)
    setLaneOrder(nextPeople)
    setProgress(0)
    setWinners([])
    setRacePositions({})
    raceTuning.current = {}
    setPresentation(false)
  }
  const savePeople = () => {
    const names = draft.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean)
    const unique = [...new Map(names.map(n => [n.toLocaleLowerCase(), n])).values()]
    applyPeople(unique.slice(0, 50).map(name => ({ id: makeId(), name })))
    setDraft('')
    setEditing(false)
  }
  const addPerson = () => { const name = prompt('Participant name')?.trim(); if (name && !people.some(p => p.name.toLowerCase() === name.toLowerCase()) && people.length < 50) applyPeople([...people, { id: makeId(), name }]) }
  const removePerson = (id: string) => applyPeople(people.filter(x => x.id !== id))
  const shufflePeople = () => applyPeople(shuffled(people))
  const copyWinner = async () => { if (winners.length) await navigator.clipboard?.writeText(winners.map((p, i) => `${i + 1}. ${p.name}`).join(' · ')) }
  const exportTeam = () => { const blob = new Blob([people.map(p => p.name).join('\n')], { type: 'text/plain' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'my-team.txt'; a.click(); URL.revokeObjectURL(url) }
  const historyItems = results.map((r, i) => {
    const pastWinners = r.winners && r.winners.length > 0 ? r.winners : [{ id: r.id, name: r.name }]
    const winnerNames = pastWinners.map(person => person.name).join(', ')
    const winnerCountLabel = pastWinners.length === 1 ? 'winner' : 'winners'
    return <div className="history-item" key={`${r.id}-${r.date}`}>
      <span className="history-emoji">{modes.find(m => m.id === r.mode)?.emoji}</span>
      <span><b>{winnerNames}</b><small>{pastWinners.length} {winnerCountLabel} · {new Date(r.date).toLocaleString()}</small></span>
      {i === 0 && <Crown size={16} />}
    </div>
  })

  return <div className="app-shell" data-theme={theme}>
    <header className="topbar">
      <a className="brand" href="#" aria-label="Race Picker home"><span className="brand-mark">r<span>✳</span></span><span>race<span className="brand-light">picker</span></span></a>
      <div className="top-actions">
        <button className="icon-button subtle" onClick={() => setShowHistory(v => !v)} aria-label="Race history"><History size={18}/><span className="desktop-only">History</span>{results.length > 0 && <i className="count-dot"/>}</button>
        <button className="icon-button subtle" onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')} aria-label="Toggle theme">{theme === 'light' ? <Moon size={18}/> : <Sun size={18}/>}</button>
      </div>
    </header>

    <main className="main-content">
      <section className="intro">
        <div className="eyebrow"><span className="live-dot"/> THE TEAM'S FAVOURITE WAY TO PICK</div>
        <h1>Who's <span>next?</span></h1>
        <p className="intro-copy">No awkward volunteering. No picking favourites.<br className="desktop-only"/> Just a little friendly competition.</p>
      </section>

      <div className="workspace">
        <section className="game-panel">
          <div className="panel-heading"><div><span className="step-label">01 / CHOOSE YOUR GAME</span><h2>Pick a race</h2></div><span className="tiny-note">Choose your champion's arena</span></div>
          <div className="mode-grid">
            {modes.map(m => <button key={m.id} className={`mode-card ${mode === m.id ? 'active' : ''}`} onClick={() => !running && setMode(m.id)} disabled={running}>
              <span className="mode-emoji" style={{ background: m.color }}>{m.emoji}</span><span className="mode-copy"><b>{m.name}</b><small>{m.detail}</small></span>{mode === m.id && <span className="mode-check"><Check size={14}/></span>}
            </button>)}
          </div>
          <div className="track-card">
            <div className="track-top"><div><span className="step-label">02 / THE STARTING LINE</span><h2>{selectedMode.name} <span className="track-tag">LIVE TRACK</span></h2></div><button className="mini-icon" onClick={() => setPresentation(true)} title="Presentation mode"><Expand size={16}/></button></div>
            <div className={`race-track ${mode} ${running ? 'is-running' : ''} ${progress >= 1 ? 'is-finished' : ''}`}>
              <div className="track-sky"><span className="sun-glow"/><span className="cloud cloud-one"/><span className="cloud cloud-two"/></div>
              <div className="finish-line"><span>FINISH</span></div>
              {laneOrder.length ? laneOrder.slice(0, 10).map((person, i) => <div className="race-lane" key={person.id}>
                <span className="lane-name"><span>{person.name}</span>{running && <small>#{rankById.get(person.id)}</small>}</span><div className="lane-line"/><span className={`racer ${winners.some(w => w.id === person.id) && progress >= 1 ? 'winner-racer' : ''}`} style={{ left: `calc(18% + ${(racePositions[person.id] ?? 0) * 80}% )`, transition: 'left 90ms linear' }}><small className="racer-rank">#{rankById.get(person.id)}</small>{characters[mode][i % characters[mode].length]}</span>
              </div>) : <div className="empty-track"><span className="empty-characters">{selectedMode.emoji} 🏁</span><b>Your race starts here</b><small>Add your crew, then hit the button.</small></div>}
              <div className="track-ground"/>
            </div>
            <div className="track-footer"><span><i className="status-dot"/>{running ? 'RACE IN PROGRESS' : progress >= 1 ? 'RACE COMPLETE' : 'READY WHEN YOU ARE'}</span><span>{laneOrder.length || people.length} racers</span></div>
          </div>
          <div className="race-controls">
            <div className="control-left"><button className={`sound-toggle ${sound ? 'sound-enabled' : ''}`} onClick={() => { const next = !sound; setSound(next); if (running) { if (next) startRaceSound(); else stopRaceSound() } }}>{sound ? <Volume2 size={16}/> : <VolumeX size={16}/>} Sound {sound ? 'on' : 'off'}</button><button className="sound-toggle" onClick={() => setShowSettings(v => !v)}><Settings2 size={16}/> Settings</button></div>
            <div className="control-right">{running ? <button className="start-button secondary-start" onClick={reset}><RotateCcw size={17}/> Cancel race</button> : <button className="start-button" onClick={start} disabled={available.length === 0}><span>Start the race</span><span className="start-icon"><Dices size={19}/></span></button>}</div>
          </div>
          {showSettings && <div className="settings-panel"><label>Race duration <b>{duration}s</b><input type="range" min="5" max="60" value={duration} onChange={e => setDuration(Number(e.target.value))}/><span className="setting-range-labels"><span>5 seconds</span><span>60 seconds</span></span></label><label>Number of winners <b>{effectiveWinnerCount}</b><input type="range" min="1" max={Math.max(1, available.length)} value={effectiveWinnerCount} onChange={e => setWinnerCount(Number(e.target.value))}/><span className="setting-range-labels"><span>1 winner</span><span>{available.length} winners</span></span></label><label className="check-setting"><input type="checkbox" checked={excludeWinner} onChange={e => setExcludeWinner(e.target.checked)}/> Exclude the previous winner from the next race</label></div>}
        </section>

        <aside className="people-panel">
          <div className="people-heading"><div><span className="step-label">03 / YOUR PEOPLE</span><h2>The lineup <span className="people-count">{people.length}</span></h2></div><button className="mini-icon" onClick={() => setEditing(v => !v)} title="Edit participants"><Settings2 size={17}/></button></div>
          <p className="people-hint">Who's in the running today?</p>
          {editing ? <div className="editor"><textarea value={draft || people.map(p => p.name).join('\n')} onChange={e => updateDraft(e.target.value)} onFocus={() => { if (!draft) setDraft(people.map(p => p.name).join('\n')) }} placeholder="One name per line"/> <div className="editor-actions"><button className="text-button" onClick={() => { setDraft(''); setEditing(false) }}>Cancel</button><button className="small-primary" onClick={savePeople}>Save list</button></div><small>One name per line. Up to 50 participants.</small></div> : <>
            <div className="people-list">{people.map((p, i) => <div className="person-row" key={p.id}><span className={`avatar avatar-${i % 6}`}>{['✳','●','◆','▲','✦','◉'][i % 6]}</span><span className="person-name">{p.name}</span><button className="remove-person" onClick={() => removePerson(p.id)} aria-label={`Remove ${p.name}`}><X size={14}/></button></div>)}</div>
            <div className="people-actions"><button className="add-button" onClick={addPerson} disabled={people.length >= 50}><Plus size={16}/> Add person</button><button className="text-button" onClick={exportTeam}><ArrowDownUp size={14}/> Export</button></div>
            <button className="shuffle-button" onClick={shufflePeople}><Shuffle size={14}/> Shuffle lineup</button>
          </>}
          <div className="fairness-note"><span className="fairness-icon">✳</span><span><b>Fair is fair.</b><small>Everyone gets an equal shot. Winners are randomly selected without repeats before the race begins.</small></span></div>
        </aside>
      </div>
      <footer className="page-footer"><span>MADE FOR THE MOMENT BEFORE <b>“WHO'S HOSTING?”</b></span><span>Less deciding. More doing. <span className="footer-heart">♥</span></span></footer>
    </main>

    {showHistory && <div className="drawer-backdrop" onClick={() => setShowHistory(false)}><aside className="history-drawer" onClick={e => e.stopPropagation()}><div className="drawer-head"><div><span className="step-label">PAST RACES</span><h2>Hall of fame</h2></div><button className="mini-icon" onClick={() => setShowHistory(false)}><X size={18}/></button></div>{results.length ? historyItems : <div className="history-empty"><Trophy size={30}/><b>No winners yet</b><small>Your first champion is waiting.</small></div>}<button className="clear-history" onClick={() => setResults([])}>Clear history</button></aside></div>}

    {presentation && <div className="presentation"><div className="presentation-top"><span className="brand"><span className="brand-mark">r<span>✳</span></span> race<span className="brand-light">picker</span></span><span className="presentation-label">{running ? 'THE RACE IS ON' : progress >= 1 ? 'WE HAVE A WINNER' : 'PRESENTATION MODE'}</span><button className="icon-button" onClick={() => setPresentation(false)}><X size={20}/> Exit</button></div><div className="presentation-content">{progress >= 1 && winners.length ? <div className="winner-reveal"><div className="confetti">✦　✳　✧　✦　✳</div><span className="winner-crown">🏆</span><span className="step-label">{winners.length === 1 ? 'THE NEXT TEAM CHAMPION' : `${winners.length} TEAM CHAMPIONS`}</span><h1>{winners.length === 1 ? winners[0].name : 'We have our winners!'}<span>{winners.length === 1 ? '!' : ''}</span></h1><div className="winner-list">{winners.map((person, i) => <div className="winner-list-item" key={person.id}><span className="winner-rank">{['🥇','🥈','🥉'][i] || `${i + 1}.`}</span><b>{person.name}</b></div>)}</div><p>{winners.length === 1 ? "You're hosting the next team activity." : 'You’re all hosting the next team activity.'}</p><div className="winner-actions"><button className="start-button" onClick={copyWinner}><Copy size={17}/> Copy winners</button><button className="start-button secondary-start" onClick={reset}><RotateCcw size={17}/> Race again</button><button className="text-button" onClick={() => setPresentation(false)}>Back to setup</button></div></div> : <div className="presentation-race"><span className="step-label">{selectedMode.emoji} {selectedMode.name.toUpperCase()}</span><h1>{running ? 'And they’re off!' : 'Ready, set, go!'}</h1><p>{running ? 'The team is watching…' : 'Start the race when everyone is ready.'}</p><div className="big-track"><div className="big-finish-line"><span>FINISH</span></div>{laneOrder.map((p,i) => <div className="big-lane" key={p.id}><span className="big-lane-name"><span>{p.name}</span>{running && <small>#{rankById.get(p.id)}</small>}</span><div className="big-lane-line"/><span className="big-racer" style={{ left: `calc(22% + ${(racePositions[p.id] ?? 0) * 76}% )` }}><small className="racer-rank">#{rankById.get(p.id)}</small>{characters[mode][i % characters[mode].length]}</span></div>)}</div>{!running && <button className="start-button" onClick={start}>Start the race <Dices size={18}/></button>}</div>}</div></div>}
  </div>
}
