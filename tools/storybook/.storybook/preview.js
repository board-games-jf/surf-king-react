import React from 'react'
import { useGlobals } from '@storybook/preview-api'
import { ReviewThemeProvider } from '../preview/ReviewTheme'
import '../../../src/index.css'
import '../../../src/components/Board/Board.css'
import '../../../src/components/Board/R1Hud.css'
import '../../../src/components/Board/ResponsivePlayerHud.css'

const size = (name, width, height, type) => ({ name, styles: { width: width + 'px', height: height + 'px' }, type })

// A theme update must not remount or reset the current story.
function withReviewTheme(Story) {
    const [globals, updateGlobals] = useGlobals()
    return <ReviewThemeProvider theme={globals.surfKingTheme} mode={globals.surfKingMode} view={globals.surfKingView} setTheme={theme => updateGlobals({ surfKingTheme: theme })}>
        <Story/>
    </ReviewThemeProvider>
}

export default {
    globalTypes: {
        surfKingMode: {
            description: 'Game mode for current gameplay stories',
            toolbar: {
                title: 'Game mode', icon: 'grid', dynamicTitle: true,
                items: [
                    { value: 'dynamic', title: 'Dynamic Random' },
                    { value: 'fixed', title: 'Fixed' },
                    { value: 'classic', title: 'Classic' },
                    { value: 'draft', title: 'Dynamic Draft' },
                ],
            },
        },
        surfKingView: {
            description: 'Renderer for playable matches',
            toolbar: {
                title: 'Board view', icon: 'eye', dynamicTitle: true,
                items: [{ value: '2d', title: '2D' }, { value: '3d', title: '3D' }],
            },
        },
        surfKingTheme: {
            description: 'Surf King theme (current player-facing stories)',
            toolbar: {
                title: 'Theme', icon: 'circlehollow',
                items: [{ value: 'light', title: 'Light' }, { value: 'dark', title: 'Sunset' }],
                dynamicTitle: false,
            },
        },
    },
    initialGlobals: { surfKingTheme: 'light', surfKingMode: 'dynamic', surfKingView: '3d' },
    decorators: [withReviewTheme],
    parameters: {
        layout: 'fullscreen',
        viewport: {
            viewports: {
                mobileSmall: size('Mobile S · 320 × 568', 320, 568, 'mobile'),
                mobile: size('Mobile · 390 × 844', 390, 844, 'mobile'),
                shortMobile: size('Short mobile · 320 × 460', 320, 460, 'mobile'),
                landscape: size('Landscape · 780 × 320', 780, 320, 'mobile'),
                tablet: size('Tablet · 768 × 1024', 768, 1024, 'tablet'),
                desktop: size('Desktop · 1440 × 900', 1440, 900, 'desktop'),
                largeDesktop: size('Large desktop · 1920 × 1080', 1920, 1080, 'desktop'),
            },
        },
        options: { storySort: { order: [
            'Foundations',
            'Components', [
                'Actions', ['Button', 'Icon button', 'Close button'],
                'Forms & Selection', ['Text field', 'Selection control', 'Participant controller', 'Language picker'],
                'Feedback', ['Status badge', 'Notice'],
                'Surfaces & Overlays', ['Panel'],
                'Players', ['Energy', 'Player HUD'],
                'Cards', ['Faces', 'Inspection'],
                'Match', ['Status', 'Surfboard HUD', 'Hex inspection', 'Utilities'],
            ],
            'Screens', ['Home', 'Online', ['Match setup', 'Private room']],
            'Journeys', 'Gameplay', 'Assets & Studio', 'Legacy',
        ] } },
    },
}
