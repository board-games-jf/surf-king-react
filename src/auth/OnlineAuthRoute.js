import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { createConfiguredOnlineAuth, isOnlineAuthPreviewEnabled, takeOnlineCallback } from './onlineAuthPreview'
import OnlineEntry from '../pages/OnlineEntry'

// Keep the callback code in memory, never in the router, logs or another storage key.
let callback = {}
let adapterPromise
let callbackConsumed = false

export function prepareOnlineAuthCallback(env = process.env, browser = window) {
    if (isOnlineAuthPreviewEnabled(env, browser.location)) {
        callback = takeOnlineCallback(browser)
    }
}

function consumeCallback() {
    if (callbackConsumed) return {}
    callbackConsumed = true
    const value = callback
    callback = {}
    return value
}

function loadAdapter() {
    if (!adapterPromise) {
        adapterPromise = import('@supabase/supabase-js')
            .then(({ createClient }) => createConfiguredOnlineAuth({ createClient, env: process.env, browser: window }))
            .catch(error => {
                adapterPromise = undefined
                throw error
            })
    }
    return adapterPromise
}

export default function OnlineAuthRoute() {
    const enabled = isOnlineAuthPreviewEnabled(process.env, window.location)
    const [adapter, setAdapter] = useState(null)
    const [error, setError] = useState(false)
    const [retry, setRetry] = useState(0)
    const [entryCallback, setEntryCallback] = useState(null)

    useEffect(() => {
        if (!enabled) return undefined
        let active = true
        setError(false)
        loadAdapter().then(value => {
            if (active) {
                setEntryCallback(consumeCallback())
                setAdapter(value)
            }
        }).catch(() => {
            if (active) setError(true)
        })
        return () => { active = false }
    }, [enabled, retry])

    if (!enabled) return <main className="sk-match-setup">
        <h1>Online play</h1>
        <section className="sk-setup-panel">
            <p>Online identity is not available in this environment.</p>
            <Link to="/local">Play locally</Link>{' · '}<Link to="/">Back</Link>
        </section>
    </main>
    if (error) return <main className="sk-match-setup">
        <h1>Online identity</h1>
        <section className="sk-setup-panel">
            <p role="alert">Could not initialize authentication. Your local game remains available.</p>
            <button type="button" onClick={() => setRetry(value => value + 1)}>Retry</button>{' · '}<Link to="/">Back</Link>
        </section>
    </main>
    if (!adapter || entryCallback === null) return <main className="sk-match-setup"><p role="status">Loading online identity…</p></main>
    return <OnlineEntry adapter={adapter} callback={entryCallback}/>
}
