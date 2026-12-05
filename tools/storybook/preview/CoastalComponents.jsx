import React from 'react'
import { CoastalSurface, Shell as SharedShell } from '../../../src/components/CoastalHome/CoastalShell'
import { useReviewTheme } from './ReviewTheme'
import { englishHomeText } from './homeLocale'
export { Action, HeaderAction, Panel, Mark, Seat, Brand } from '../../../src/components/CoastalHome/CoastalShell'

export function ReviewCanvas({ children }) {
    const [theme] = useReviewTheme()
    return <CoastalSurface theme={theme} review><main className="sk-next-content">{children}</main></CoastalSurface>
}

export function Shell({ t = englishHomeText, ...props }) {
    const [theme, setTheme] = useReviewTheme()
    return <SharedShell {...props} t={t} theme={theme} setTheme={setTheme}/>
}
