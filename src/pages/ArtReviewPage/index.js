import React, { useEffect, useRef, useState } from 'react'
import Chevron from '../../components/Icons/Chevron'
import { Link } from 'react-router-dom'
import { ATHLETE_ASSET_PATHS, ATHLETE_POSES, createAthleteSurferArt } from '../../map/views/Board3D/athleteSurferArt'
import { BOARD_TYPES, BOARD_COLORS, PRESET_SURFERS, normalizeSurferStyle } from '../../map/views/Board3D/surferStyle'
import { LOCAL_PLAYER_COUNT, readLastLocalSurferPlayer, readLocalSurferProfiles, saveLocalSurferProfile } from '../../map/views/Board3D/localSurferProfiles'
import { createFreePoseEditor } from './freePoseEditor'
import { extendPreviewFingerRig } from './previewFingerRig'
import { isolateHandSurface, handReviewFrame } from './handReviewView'
import { HAND_SIDES, HAND_GESTURES } from './handGestures'
import './ArtReviewPage.css'

export const ATHLETE_SAVE_KEY = 'surf-king-surfer-preview-v1'
const POSE_LABELS = { standing: 'Em pé', relaxed: 'Relaxada', surf: 'A surfar' }

export function LocalPlayerControls({ playerId, onPlayerChange }) {
  return <label className="art-review-player">
    Jogador local
    <select aria-label="Jogador local" value={playerId}
      onChange={event => onPlayerChange(event.target.value)}>
      {Array.from({ length: LOCAL_PLAYER_COUNT }, (_, id) => (
        <option key={id} value={String(id)}>Jogador {id + 1}</option>
      ))}
    </select>
  </label>
}

export function AthleteCharacterControls({ character, onCharacter }) {
  return <fieldset className="art-review-controls">
    <legend>Personagem</legend>
    <button type="button" aria-pressed={character === 'female'} onClick={() => onCharacter('female')}>Feminina</button>
    <button type="button" aria-pressed={character === 'male'} onClick={() => onCharacter('male')}>Masculino</button>
  </fieldset>
}

export function readAthleteStyle(storage) {
  try {
    const saved = JSON.parse((storage || window.localStorage).getItem(ATHLETE_SAVE_KEY) || 'null')
    return normalizeSurferStyle({ boardColor: 'turquoise', ...saved })
  } catch (_) { return normalizeSurferStyle({ character: 'female', boardColor: 'turquoise' }) }
}

export function AthleteControls({ ready, pose, style, onPose, onStyle }) {
  return <div className="art-review-tools">
    <fieldset className="art-review-controls">
      <legend>Posição</legend>
      {ATHLETE_POSES.map(value => <button key={value} type="button" disabled={!ready}
        aria-pressed={pose === value} onClick={() => onPose(value)}>{POSE_LABELS[value]}</button>)}
    </fieldset>
    <fieldset className="art-review-controls">
      <legend>Formato da prancha</legend>
      {BOARD_TYPES.map(value => <button key={value} type="button" disabled={!ready}
        aria-pressed={style.boardType === value} onClick={() => onStyle('boardType', value)}>{value}</button>)}
    </fieldset>
    <fieldset className="art-review-controls">
      <legend>Cor da prancha</legend>
      {Object.entries(BOARD_COLORS).map(([value, color]) => <button key={value} type="button"
        className="art-review-swatch" aria-label={value} title={value} disabled={!ready}
        aria-pressed={style.boardColor === value} style={{ '--board-color': color }}
        onClick={() => onStyle('boardColor', value)} />)}
    </fieldset>
  </div>
}


const AXES = ['X', 'Y', 'Z']
const AXIS_COLORS = ['#b12a33', '#157245', '#1d5aa8']
const JOINT_LABELS = {
  Hips: 'Anca', Head: 'Cabeça', Neck: 'Pescoço', Spine: 'Coluna',
  Spine01: 'Coluna 2', Spine02: 'Coluna 3', Spine1: 'Coluna 2', Spine2: 'Coluna 3'
}
const SIDE_JOINT_LABELS = {
  Shoulder: 'Ombro', Arm: 'Braço', ForeArm: 'Antebraço', Hand: 'Mão',
  UpLeg: 'Coxa', Leg: 'Perna', Foot: 'Pé', ToeBase: 'Dedos do pé', Toe: 'Dedos do pé'
}
const FINGER_LABELS = { Thumb: 'Polegar', Index: 'Indicador', Middle: 'Médio', Ring: 'Anelar', Pinky: 'Mindinho' }
function jointLabel(name) {
  const finger = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)0?([123])$/.exec(name)
  if (finger) return FINGER_LABELS[finger[2]] + ' ' + finger[3] + (finger[1] === 'Left' ? ' · Esq.' : ' · Dir.')
  if (JOINT_LABELS[name]) return JOINT_LABELS[name]
  const match = /^(Left|Right)(.+)$/.exec(name)
  if (!match || !SIDE_JOINT_LABELS[match[2]]) return name
  return SIDE_JOINT_LABELS[match[2]] + (match[1] === 'Left' ? ' · Esq.' : ' · Dir.')
}

const HAND_GESTURE_LABELS = {
  open: 'Abrir mão', fist: 'Fechar mão', shaka: 'Shaka', thumbsUp: 'Positivo',
  victory: 'Vitória', relaxed: 'Mão relaxada'
}
const HAND_SIDE_LABELS = { Left: 'Esquerda', Right: 'Direita' }

export function FreePoseControls({ ready, pose, onToggle, onSelect, onRotate, onResetJoint, onResetAll, onGesture, onResetHand, onFocusJoint, onHandView, onFullBody, fingerRig }) {
  const [reverse, setReverse] = useState({ Left: false, Right: false })
  const [both, setBoth] = useState(false)
  const jointName = pose?.joints.find(joint => joint.id === pose.selectedId)?.name || ''
  const side = /^(Left|Right)Hand/.exec(jointName)?.[1]
  const available = fingerRig?.available || []
  const wrists = HAND_SIDES.map(value => pose?.joints.find(joint => joint.name === value + 'Hand'))
  const handJoints = side ? pose.joints.filter(joint => joint.name === side + 'Hand' ||
    new RegExp('^' + side + 'Hand(Thumb|Index|Middle|Ring|Pinky)0?[123]$').test(joint.name)) : []
  const bilateral = both && available.length === 2
  const gestureTarget = bilateral ? 'Both' : side
  const handAvailable = bilateral || (side && available.includes(side))
  const directions = { Left: reverse.Left ? -1 : 1, Right: reverse.Right ? -1 : 1 }
  return <fieldset className="art-review-controls free-pose-controls">
    <legend>Articulação livre</legend>
    <button type="button" disabled={!ready} aria-pressed={!!pose} onClick={onToggle}>
      {pose ? 'Sair da pose livre' : 'Editar pose livre'}
    </button>
    {pose && <div className="free-pose-panel">
      <label>Articulação
        <select value={pose.selectedId ?? ''} onChange={event => onSelect(Number(event.target.value))}>
          {pose.joints.map(joint => <option key={joint.id} value={joint.id}>{jointLabel(joint.name)} ({joint.name})</option>)}
        </select>
      </label>
      <div className="free-pose-axes">
        {AXES.map((axis, index) => <label key={axis} style={{ '--axis-color': AXIS_COLORS[index] }}>
          <span>{axis} <output>{pose.angles[index]}°</output></span>
          <input type="range" aria-label={'Rotação ' + axis} min="-180" max="180" step="1"
            value={pose.angles[index]} onChange={event => onRotate(index, Number(event.target.value))} />
        </label>)}
      </div>
      {fingerRig && <div className="free-pose-hands">
        <strong>Mãos e dedos</strong>
        <div className="free-pose-actions">
          {HAND_SIDES.map((value, i) => <button key={value} type="button"
            disabled={!wrists[i]} aria-pressed={side === value && !bilateral}
            onClick={() => { setBoth(false); onSelect(wrists[i].id) }}>
            {HAND_SIDE_LABELS[value]}
          </button>)}
          <button type="button" disabled={available.length !== 2} aria-pressed={bilateral}
            onClick={() => setBoth(!bilateral)}>Ambas (gestos)</button>
        </div>
        <small role="status">{HAND_SIDES.map(value => HAND_SIDE_LABELS[value] + ': ' +
          (available.includes(value) ? 'dedos experimentais' : 'apenas pulso')).join(' · ')}</small>
        {side && <label>Dedo ou pulso
          <select value={pose.selectedId} onChange={event => onSelect(Number(event.target.value))}>
            {handJoints.map(joint => <option key={joint.id} value={joint.id}>{jointLabel(joint.name)}</option>)}
          </select>
        </label>}
        {handAvailable && onGesture && <>
          <strong>Gestos predefinidos</strong>
          <div className="free-pose-actions">
            {HAND_GESTURES.map(gesture => <button key={gesture} type="button"
              onClick={() => onGesture(gestureTarget, gesture, bilateral ? directions : directions[side])}>
              {HAND_GESTURE_LABELS[gesture]}
            </button>)}
          </div>
          {(bilateral ? HAND_SIDES : [side]).map(value => <label key={value} className="free-pose-reverse">
            <input type="checkbox" checked={reverse[value]}
              onChange={event => setReverse(previous => ({ ...previous, [value]: event.target.checked }))} />
            Inverter flexão · {HAND_SIDE_LABELS[value]}
          </label>)}
        </>}
        {onResetHand && (side || bilateral) && <div className="free-pose-actions">
          <button type="button" onClick={() => onResetHand(gestureTarget)}>Repor {bilateral ? 'ambas as mãos' : 'mão'}</button>
        </div>}
      </div>}
      {onFocusJoint && <div className="free-pose-actions">
        <button type="button" onClick={onFocusJoint}>Aproximar articulação</button>
        {side && available.includes(side) && onHandView && <>
          <button type="button" onClick={() => onHandView('palm')}>Palma da mão</button>
          <button type="button" onClick={() => onHandView('back')}>Dorso da mão</button>
        </>}
        <button type="button" onClick={onFullBody}>Corpo inteiro</button>
      </div>}
      <div className="free-pose-actions">
        <button type="button" onClick={onResetJoint}>Repor articulação</button>
        <button type="button" onClick={onResetAll}>Repor pose</button>
      </div>
      <small>Os eixos são locais à articulação. A pose é temporária e não altera o visual guardado.</small>
    </div>}
  </fieldset>
}

// Free an imported asset's GPU resources when switching files or leaving the page.
function disposeImported(root) {
  if (!root) return
  const geometries = new Set()
  const materials = new Set()
  const textures = new Set()
  const skeletons = new Set()
  root.traverse(node => {
    if (node.isSkinnedMesh && node.skeleton) skeletons.add(node.skeleton)
    if (node.geometry) geometries.add(node.geometry)
    const mats = Array.isArray(node.material) ? node.material : node.material ? [node.material] : []
    mats.forEach(material => {
      materials.add(material)
      Object.values(material).forEach(value => {
        if (value?.isTexture) textures.add(value)
      })
    })
  })
  skeletons.forEach(skeleton => skeleton.dispose())
  textures.forEach(texture => texture.dispose())
  materials.forEach(material => material.dispose())
  geometries.forEach(geometry => geometry.dispose())
}

export default function ArtReviewPage({ previewStorage, technicalReview = true } = {}) {
  const holder = useRef(null)
  const active = useRef(null)
  const [status, setStatus] = useState('A carregar a surfista...')
  const [ready, setReady] = useState(false)
  const [selectedPose, setSelectedPose] = useState('surf')
  const [freePose, setFreePose] = useState(null)
  const [fingerRig, setFingerRig] = useState(null)
  const [style, setStyle] = useState(() => readAthleteStyle(previewStorage))
  const [playerId, setPlayerId] = useState(() => readLastLocalSurferPlayer(previewStorage))
  const characterType = style.character
  const initialStyle = useRef(style)
  initialStyle.current = style
  const chooseCharacter = character => {
    if (character === characterType) return
    active.current?.endFreePose()
    setFreePose(null)
    active.current = null
    setReady(false)
    setSaved(false)
    setStyle(current => normalizeSurferStyle({ ...current, character }))
  }
  const choosePlayer = id => {
    active.current?.endFreePose()
    setFreePose(null)
    setPlayerId(id)
    const profile = readLocalSurferProfiles(previewStorage)[id]
    const preset = PRESET_SURFERS[Number(id) % PRESET_SURFERS.length]
    const next = normalizeSurferStyle({ ...preset, ...profile })
    active.current?.setBoardStyle(next.boardType, BOARD_COLORS[next.boardColor])
    setStyle(next)
    setSaved(false)
  }
  const [saved, setSaved] = useState(false)
  const changeStyle = (key, value) => {
    const next = normalizeSurferStyle({ ...style, [key]: value })
    active.current?.setBoardStyle(next.boardType, BOARD_COLORS[next.boardColor])
    setStyle(next)
    setSaved(false)
  }
  const save = () => {
    try {
      const storage = previewStorage || window.localStorage
      storage.setItem(ATHLETE_SAVE_KEY, JSON.stringify(style))
      saveLocalSurferProfile(playerId, style, storage)
      setSaved(true)
    }
    catch (_) { setStatus('Não foi possível guardar neste navegador.') }
  }

  useEffect(() => {
    let cancelled = false
    let dispose = () => {}
    active.current = null
    setReady(false)
    setSelectedPose('surf')
    setFreePose(null)
    setFingerRig(null)

    setStatus('A preparar a visualização 3D...')
    async function start() {
      const [THREE, { GLTFLoader }, { OrbitControls }] = await Promise.all([
        import('three'),
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/controls/OrbitControls.js')
      ])
      if (cancelled || !holder.current) return

      const scene = new THREE.Scene()
      scene.background = new THREE.Color('#ccecea')
      scene.add(new THREE.HemisphereLight('#f5fffc', '#4e9793', 2.4))
      const sunlight = new THREE.DirectionalLight('#fff1d9', 2.7)
      sunlight.position.set(-3, 7, 5)
      scene.add(sunlight)
      const rim = new THREE.DirectionalLight('#b5ecfa', 1.35)
      rim.position.set(4, 3, -5)
      scene.add(rim)

      const ground = new THREE.Mesh(
        new THREE.PlaneGeometry(20, 20),
        new THREE.MeshStandardMaterial({ color: '#b3e2db', roughness: 1 })
      )
      ground.rotation.x = -Math.PI / 2
      ground.position.y = -.055
      scene.add(ground)

      const camera = new THREE.PerspectiveCamera(36, 1, .02, 200)
      const renderer = new THREE.WebGLRenderer({ antialias: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.03
      renderer.domElement.setAttribute('aria-label', 'Rotating imported GLB asset review')
      renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;touch-action:none'
      holder.current.appendChild(renderer.domElement)
      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.enablePan = false
      controls.minPolarAngle = .05
      controls.maxPolarAngle = Math.PI - .05
      controls.minDistance = .8
      controls.maxDistance = 22

      const resize = () => {
        if (!holder.current) return
        const width = Math.max(holder.current.clientWidth, 1)
        const height = Math.max(holder.current.clientHeight, 1)
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        renderer.setSize(width, height, false)
      }
      resize()
      const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
      if (observer) observer.observe(holder.current)
      else window.addEventListener('resize', resize)

      const loadedRoots = []
      let art = null
      let poseEditor = null
      let fingerResult = null
      let originalView = null
      let handReview = null
      const jointAxes = new THREE.AxesHelper(.22)
      jointAxes.visible = false
      jointAxes.material.depthTest = false
      jointAxes.renderOrder = 20
      scene.add(jointAxes)
      let frameId = 0
      const clock = new THREE.Clock()
      const reduceMotion = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const render = () => {
        frameId = requestAnimationFrame(render)
        if (!poseEditor) art?.animate(clock.getElapsedTime(), reduceMotion)
        const selectedBone = poseEditor?.selectedBone()
        jointAxes.visible = !!selectedBone && !handReview
        if (selectedBone) {
          selectedBone.getWorldPosition(jointAxes.position)
          selectedBone.getWorldQuaternion(jointAxes.quaternion)
          jointAxes.scale.setScalar(/Hand(Thumb|Index|Middle|Ring|Pinky)/.test(selectedBone.name) ? .12 : 1)
        }
        controls.update()
        renderer.render(scene, camera)
      }
      render()

      dispose = () => {
        cancelAnimationFrame(frameId)
        if (observer) observer.disconnect()
        else window.removeEventListener('resize', resize)
        controls.dispose()
        handReview?.restore()
        handReview = null
        jointAxes.dispose()
        loadedRoots.forEach(root => {
          root.removeFromParent()
          disposeImported(root)
        })
        ground.geometry.dispose()
        ground.material.dispose()
        art?.dispose()
        renderer.dispose()
        renderer.domElement.remove()
        active.current = null
      }

      const loader = new GLTFLoader()
      const character = await loader.loadAsync((process.env.PUBLIC_URL || '') + ATHLETE_ASSET_PATHS[characterType])
      if (cancelled) { disposeImported(character.scene); return }
      const root = character.scene
      loadedRoots.push(root)
      art = createAthleteSurferArt(root, {
        boardType: initialStyle.current.boardType, color: BOARD_COLORS[initialStyle.current.boardColor]
      })
      scene.add(art.display)
      const clearHandReview = () => {
        handReview?.restore()
        handReview = null
        delete renderer.domElement.dataset.handReview
      }
      const restoreView = () => {
        clearHandReview()
        if (!originalView) return
        controls.minDistance = originalView.minDistance
        controls.target.copy(originalView.target)
        camera.position.copy(originalView.position)
        camera.near = originalView.near
        camera.updateProjectionMatrix()
        controls.update()
        originalView = null
      }
      const focusJoint = (view = 'palm') => {
        const bone = poseEditor?.selectedBone()
        if (!bone) return
        if (!originalView) originalView = { minDistance: controls.minDistance, target: controls.target.clone(),
          position: camera.position.clone(), near: camera.near }
        clearHandReview()
        let wrist = bone
        while (wrist && !wrist.userData.previewFistGeometry) wrist = wrist.parent
        if (wrist) {
          handReview = isolateHandSurface(art.display, wrist, ground)
          if (handReview) {
            const frame = handReviewFrame(THREE, wrist, wrist.userData.previewFistGeometry)
            const halfFov = THREE.MathUtils.degToRad(camera.fov / 2)
            const limiting = Math.min(halfFov, Math.atan(Math.tan(halfFov) * camera.aspect))
            const distance = frame.radius / Math.sin(limiting) * 1.12
            controls.target.copy(frame.center)
            controls.minDistance = frame.radius * 1.2
            camera.near = Math.max(.001, frame.radius * .03)
            camera.updateProjectionMatrix()
            camera.position.copy(frame.center).addScaledVector(frame.normal, view === 'back' ? -distance : distance)
            renderer.domElement.dataset.handReview = wrist.name + ':' + view + ':' + handReview.triangles
            controls.update()
            return
          }
        }
        const direction = camera.position.clone().sub(controls.target).normalize()
        bone.getWorldPosition(controls.target)
        controls.minDistance = .045
        camera.position.copy(controls.target).addScaledVector(direction, /Hand/.test(bone.name) ? .35 : .8)
        controls.update()
      }
      const endFreePose = () => {
        poseEditor?.resetAll()
        poseEditor = null
        jointAxes.visible = false
        restoreView()
      }
      active.current = {
        setBoardStyle: art.setBoardStyle,
        selectPose: pose => {
          endFreePose()
          try { art.setPose(pose); setStatus(''); return true }
          catch (error) { art.setPose('base'); setStatus(error.message); return false }
        },
        startFreePose: () => {
          art.animate(0, true)
          if (!fingerResult) {
            try { fingerResult = extendPreviewFingerRig(THREE, root) }
            catch (error) { fingerResult = { available: [], unsupported: ['Left', 'Right'], diagnostics: { reason: error.message } } }
            setFingerRig(fingerResult)
            renderer.domElement.dataset.fingerRig = fingerResult.available.join(',') || 'unsupported'
            renderer.domElement.dataset.fingerDiagnostics = JSON.stringify(fingerResult.diagnostics || {})
          }
          const editor = createFreePoseEditor(THREE, root)
          const state = editor.snapshot()
          if (!state.joints.length) return null
          poseEditor = editor
          return state
        },
        endFreePose,
        selectJoint: id => {
          const state = poseEditor?.select(id)
          if (handReview) focusJoint()
          return state
        },
        rotateJoint: (axis, degrees) => poseEditor?.setAxis(axis, degrees),
        resetJoint: () => poseEditor?.resetJoint(),
        resetPose: () => poseEditor?.resetAll(),
        applyGesture: (side, gesture, direction) => {
          const state = poseEditor?.applyHandGesture(side, gesture, direction)
          renderer.domElement.dataset.fistContact = JSON.stringify(poseEditor?.fistDiagnostics() || {})
          renderer.domElement.dataset.gestureContact = JSON.stringify(poseEditor?.gestureDiagnostics() || {})
          return state
        },
        resetHand: side => poseEditor?.resetHand(side),
        focusJoint,
        restoreView
      }
      renderer.domElement.dataset.athleteCharacter = characterType
      setStatus('')
      setReady(true)
      const fitted = new THREE.Box3().setFromObject(art.display, true)
      const center = fitted.getCenter(new THREE.Vector3())
      const height = Math.max(fitted.getSize(new THREE.Vector3()).y, 1.4)
      const distance = Math.max(height * 2.5, 3.8)
      controls.target.set(0, center.y, 0)
      camera.position.set(distance * .58, center.y + distance * .28, distance * .85)
      controls.update()
    }
    start().catch(error => {
      if (!cancelled) {
        dispose()
        setStatus('Erro a carregar GLB: ' + (error?.message || 'ficheiro incompatível'))
      }
    })

    return () => {
      cancelled = true
      dispose()
    }
  }, [characterType])

  return (
    <main className="art-review">
      <header className="art-review-header">
        <Link to="/"><Chevron direction="left"/> Início</Link>
        <div>
          <h1>Cria o teu surfista</h1>
          <p>Modelos selecionados · Personalização visual · Câmara livre</p>
        </div>
      </header>
      <div className={!technicalReview ? "art-review-grid is-customizing" : freePose ? "art-review-grid is-posing" : "art-review-grid"}>
        <div className="art-review-settings">
          <LocalPlayerControls playerId={playerId} onPlayerChange={choosePlayer} />
          <AthleteCharacterControls character={characterType} onCharacter={chooseCharacter} />
          <AthleteControls ready={ready} pose={selectedPose} style={style}
            onPose={pose => {
              setFreePose(null)
              if (active.current?.selectPose(pose)) setSelectedPose(pose)
              else setSelectedPose('base')
            }} onStyle={changeStyle} />
        </div>
        {technicalReview && <div className="art-review-pose-tools">
          <FreePoseControls ready={ready} pose={freePose}
            onToggle={() => {
              if (freePose) { active.current?.endFreePose(); setFreePose(null) }
              else setFreePose(active.current?.startFreePose() || null)
            }}
            onSelect={id => setFreePose(active.current?.selectJoint(id) || null)}
            onRotate={(axis, degrees) => setFreePose(active.current?.rotateJoint(axis, degrees) || null)}
            onResetJoint={() => setFreePose(active.current?.resetJoint() || null)}
            onResetAll={() => setFreePose(active.current?.resetPose() || null)}
            fingerRig={fingerRig}
            onGesture={(side, gesture, direction) => setFreePose(active.current?.applyGesture(side, gesture, direction) || null)}
            onResetHand={side => setFreePose(active.current?.resetHand(side) || null)}
            onFocusJoint={() => active.current?.focusJoint()}
            onHandView={view => active.current?.focusJoint(view)}
            onFullBody={() => active.current?.restoreView()} />
        </div>}
        <section className="art-review-stage" aria-label="Pré-visualização 3D real">
          <div className="art-review-canvas" ref={holder} />
          {status && <div className="art-review-status" role="status">{status}</div>}
        </section>
      </div>
      <footer className="art-review-footer">
        <div className="art-review-controls">
          <button type="button" disabled={!ready} onClick={save}>Guardar visual</button>
          {technicalReview && ready && <Link to="/catalog" state={{ athletePlayerId: playerId }}>Ver no tabuleiro</Link>}
          <Link to="/local">Jogo local</Link>
        </div>
        {saved && <p role="status">{previewStorage ? 'Appearance saved in this review session only.' : <>Visual associado ao jogador {Number(playerId) + 1} neste navegador. Abre novamente o tabuleiro 3D para o veres.</>}</p>}
        <p>No jogo, a cor da prancha continua a identificar cada jogador. O modelo e o formato são pessoais após guardar. Cabelo, pele e roupa continuam na textura original. Arrasta para rodar.</p>
      </footer>
    </main>
  )
}
