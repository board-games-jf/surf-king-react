import React, { useEffect, useState } from 'react'
import HomePage from '../pages/HomePage'
import { Action, Notice } from '../components/Board/CoastalPrimitives'
import { createConfiguredOnlineAuth, isOnlineAuthEnabled, takeOnlineCallback } from './onlineAuthPreview'
import OnlineEntry from '../pages/OnlineEntry'

// Keep the callback code in memory, never in the router, logs or another storage key.
let callback = {}
let adapterPromise
let callbackConsumed = false

export function prepareOnlineAuthCallback(env = process.env, browser = window) {
    if (isOnlineAuthEnabled(env, browser.location)) {
        callback = takeOnlineCallback(browser, env)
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
    const enabled = isOnlineAuthEnabled(process.env, window.location)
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

    if (!enabled) return <HomePage>{t => <Notice role="status">{t('authUnavailable')}</Notice>}</HomePage>
    if (error) return <HomePage>{t => <><Notice role="alert">{t('authInitFailed')}</Notice>
        <Action onClick={() => setRetry(value => value + 1)}>{t('retry')}</Action></>}</HomePage>
    if (!adapter || entryCallback === null) return <HomePage>{t => <p role="status">{t('checkingSession')}</p>}</HomePage>
    return <OnlineEntry adapter={adapter} callback={entryCallback}/>
}
