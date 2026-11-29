import React from 'react'
import Chevron from '../../components/Icons/Chevron'
import { Link } from 'react-router-dom'
import { STUDIO_GROUPS, filterStudioLibrary, studioSelection } from './studioLibraryState'
import cardBack from '../../assets/cards/r1/cardback.webp'
import './StudioWorkspace.css'

export function StudioLibrary({ selected, query, onQuery, onSelect }) {
  const current = studioSelection(selected)
  const results = filterStudioLibrary(query, selected)
  return <aside className="studio-library" aria-label="Animation library">
    <div className="studio-library-heading"><span>Library</span><small>{STUDIO_GROUPS.reduce((count, group) => count + group.items.length, 0)} entries</small></div>
    <label className="studio-search">Find animation<input type="search" value={query} placeholder="Search effects…" onChange={event => onQuery(event.target.value)} /></label>
    <nav className="studio-categories" aria-label="Animation categories">
      {STUDIO_GROUPS.map(group => <button type="button" key={group.id} aria-pressed={current.group === group.id}
        onClick={() => { onQuery(''); onSelect(group.items[0].id) }}>{group.label}<small>{group.items.length}</small></button>)}
    </nav>
    <div className="studio-library-results">
      {!results.length && <p role="status">No matching animations.</p>}
      {results.map(group => <section key={group.id}><h3>{group.label}</h3>
        {group.items.map(item => <button type="button" key={item.id} aria-pressed={selected === item.id} onClick={() => onSelect(item.id)}>{item.label}</button>)}
      </section>)}
    </div>
  </aside>
}

export default function StudioWorkspace({ library, title, viewport, inspector, transport, onClose, toolbar }) {
  return <main className="board-catalog studio-workspace">
    <header className="studio-header">
      <div className="studio-brand"><img src={cardBack} alt="" /><div><h1>Surf King Studio</h1><small>Animation Lab</small></div></div>
      <nav aria-label="Studio navigation">
        {onClose && <button type="button" onClick={onClose}><Chevron direction="left"/> Animation Studio</button>}
        <Link to="/catalog">Board catalog</Link><Link to="/customize">Customize</Link><Link to="/local">Local game</Link><Link to="/">Home</Link>
      </nav>
    </header>
    {toolbar}
    <div className="studio-layout">
      {library}
      <div className={transport ? "studio-center" : "studio-center studio-center-board"}>
        <div className="studio-viewport-bar"><span>Scene preview</span><strong>{title}</strong></div>
        <section className="board-catalog-stage studio-viewport" aria-label="Interactive 3D scene">{viewport}</section>
        {transport && <section className="studio-transport" aria-label="Playback controls">{transport}</section>}
      </div>
      <aside className="board-catalog-panel studio-inspector" aria-label="Animation inspector">{inspector}</aside>
    </div>
  </main>
}
