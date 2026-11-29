import React, { useEffect, useRef, useState } from 'react'
import MapCameraControls from './MapCameraControls'

// The heavy Three.js scene is imported only after the 3D view is selected.
export default function Board3D({ snapshot, onCellSelect, onCellHover, onUnavailable, focusCellId = null, previewFemaleAthlete = true, athleteBoardType = null, sunburnPreview = null, bigWavePreview = null, amuletPreview = null, stonePreview = null, stormPreview = null, cyclonePreview = null, islandPreview = null, energyPreview = null, lifeguardPreview = null, jumpPreview = null, currentPreview = null, changePreview = null, hangLoosePreview = null, onDiscardSelect = null, focusPlayerRequest = null, viewToggle = null, studioProfile = null, onStudioReady = null, studioTime = 0, previewProfiles = null, mapTools }) {
    const container = useRef(null)
    const scene = useRef(null)
    const latestClick = useRef(onCellSelect)
    const latestHover = useRef(onCellHover)
    const latestDiscardSelect = useRef(onDiscardSelect)
    const latestSnapshot = useRef(snapshot)
    const latestIds = useRef(true)
    const latestError = useRef(onUnavailable)
    const latestStudioReady = useRef(onStudioReady)
    const latestStudioTime = useRef(studioTime)
    const latestFocus = useRef(focusCellId)
    const latestPlayerFocus = useRef(focusPlayerRequest)
    const [error, setError] = useState(null)
    const [showIds, setShowIds] = useState(!studioProfile)
    latestClick.current = onCellSelect
    latestHover.current = onCellHover
    latestDiscardSelect.current = onDiscardSelect
    latestSnapshot.current = snapshot
    latestIds.current = showIds
    latestError.current = onUnavailable
    latestStudioReady.current = onStudioReady
    latestStudioTime.current = studioTime
    latestFocus.current = focusCellId
    latestPlayerFocus.current = focusPlayerRequest

    useEffect(() => {
        let cancelled = false
        let instance = null
        import('./createScene').then(({ createScene }) => {
            if (cancelled || !container.current) return
            instance = createScene(
                container.current,
                (id, corners) => latestClick.current(id, corners),
                (message) => {
                    setError(message)
                    if (latestError.current) latestError.current(message)
                },
                { previewFemaleAthlete, athleteBoardType, studioProfile, previewProfiles, onStudioReady: ready => latestStudioReady.current?.(ready), onCellHover: id => latestHover.current?.(id), onDiscardSelect: () => latestDiscardSelect.current?.() }
            )
            scene.current = instance
            instance.setStudioTime?.(latestStudioTime.current)
            instance.update(latestSnapshot.current)
            instance.toggleIds(latestIds.current)
            if (Number.isInteger(latestFocus.current)) instance.focusCell(latestFocus.current)
            if (latestPlayerFocus.current) instance.focusPlayer(latestPlayerFocus.current.playerId)
        }).catch((cause) => {
            if (cancelled) return
            const message = 'The 3D board could not be loaded: ' + (cause?.message || 'Unknown error')
            setError(message)
            if (latestError.current) latestError.current(message)
        })
        return () => {
            cancelled = true
            if (instance) instance.dispose()
            if (scene.current === instance) scene.current = null
        }
        // Mount the GPU scene once; update game state separately.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [previewFemaleAthlete, athleteBoardType, studioProfile, previewProfiles])

    useEffect(() => { scene.current?.setStudioTime?.(studioTime) }, [studioTime])

    useEffect(() => {
        if (scene.current) scene.current.update(snapshot)
    }, [snapshot])

    useEffect(() => {
        if (sunburnPreview) scene.current?.playSunburn(sunburnPreview.playerId)
    }, [sunburnPreview])

    useEffect(() => {
        if (bigWavePreview) scene.current?.playBigWave(bigWavePreview.playerId, bigWavePreview.tsunami)
    }, [bigWavePreview])

    useEffect(() => {
        if (amuletPreview) scene.current?.playAmulet(amuletPreview.playerId)
    }, [amuletPreview])

    useEffect(() => {
        if (stonePreview) scene.current?.playStone(stonePreview.cellId)
    }, [stonePreview])

    useEffect(() => {
        if (stormPreview) scene.current?.playStorm(stormPreview.cellId)
    }, [stormPreview])

    useEffect(() => {
        if (cyclonePreview) scene.current?.playCyclone(cyclonePreview.cellId)
    }, [cyclonePreview])

    useEffect(() => {
        if (islandPreview) scene.current?.playIsland(islandPreview.cellId)
    }, [islandPreview])

    useEffect(() => {
        if (energyPreview) scene.current?.playEnergy(energyPreview.playerId)
    }, [energyPreview])

    useEffect(() => {
        if (lifeguardPreview) scene.current?.playLifeguard(lifeguardPreview.playerId)
    }, [lifeguardPreview])

    useEffect(() => {
        if (jumpPreview) scene.current?.playJump(jumpPreview.playerId)
    }, [jumpPreview])

    useEffect(() => {
        if (currentPreview) scene.current?.playSurfCurrent(currentPreview.playerId)
    }, [currentPreview])

    useEffect(() => {
        if (changePreview) scene.current?.playChange(changePreview.playerId, changePreview.targetId, changePreview.targetCell)
    }, [changePreview])

    useEffect(() => {
        if (hangLoosePreview) scene.current?.playHangLoose(hangLoosePreview.playerId)
    }, [hangLoosePreview])

    useEffect(() => {
        if (scene.current) scene.current.toggleIds(showIds)
    }, [showIds])

    useEffect(() => {
        if (Number.isInteger(focusCellId)) scene.current?.focusCell(focusCellId)
    }, [focusCellId])

    useEffect(() => {
        if (focusPlayerRequest) scene.current?.focusPlayer(focusPlayerRequest.playerId)
    }, [focusPlayerRequest])

    return (
        <div className="surf-scene">
            <div ref={container} style={{ position: 'absolute', inset: 0 }} />
            {!studioProfile && <MapCameraControls mapTools={mapTools} scene={scene} showIds={showIds}
                onToggleIds={() => setShowIds(value => !value)} viewToggle={viewToggle}/>}
            {error && <div role="alert" style={{ position: 'absolute', bottom: 12, background: 'white' }}>{error}</div>}
        </div>
    )
}
