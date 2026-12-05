import React, { useState } from 'react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import ObstacleGalleryPage from '../../../../src/pages/ObstacleGalleryPage'
import BoardCatalogPage from '../../../../src/pages/BoardCatalogPage'
import SurferStudioPage from '../../../../src/pages/SurferStudioPage'

// Reuse the production tools and actual model factories. Keep appearance saves
// within this review session instead of writing to a player's browser profiles.
function createReviewStorage() {
    const values = new Map()
    return {
        getItem: key => values.has(key) ? values.get(key) : null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: key => values.delete(key),
    }
}
function StudioReview({ initialPath }) {
    const [storage] = useState(createReviewStorage)
    return <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
            <Route path="/obstacles" element={<ObstacleGalleryPage/>}/>
            <Route path="/catalog" element={<BoardCatalogPage previewStorage={storage}/>}/>
            <Route path="/animations" element={<BoardCatalogPage animationStudio previewStorage={storage}/>}/>
            <Route path="/customize" element={<SurferStudioPage previewStorage={storage}/>}/>
            <Route path="/surfers" element={<SurferStudioPage previewStorage={storage}/>}/>
            <Route path="*" element={<main style={{ padding: 24 }}><h1>Storybook studio</h1><p>Choose another story in the sidebar to review player-facing screens.</p></main>}/>
        </Routes>
    </MemoryRouter>
}

export default {
    title: 'Assets & Studio/3D library',
    parameters: { layout: 'fullscreen', docs: { description: { component: 'Live development-only model, rig, board and animation tools from the application. No duplicated geometry or game session. Appearance saves use in-memory storage, and links navigate only within this isolated review router. Existing application routes remain until functional parity and route migration are validated.' } } },
    render: args => <StudioReview key={args.initialPath} {...args}/>,
    argTypes: { initialPath: { control: false } },
}
export const Obstacles = { args: { initialPath: '/obstacles' } }
export const SurfersAndBoards = { name: 'Surfers, boards, poses and hands', args: { initialPath: '/customize' } }
export const BoardCatalog = { name: 'Board catalog', args: { initialPath: '/catalog' } }
export const AnimationStudio = { name: 'Animation studio and effects', args: { initialPath: '/animations' } }
