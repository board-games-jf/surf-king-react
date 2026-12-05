import React, { useState } from 'react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import ObstacleGalleryPage from '../../../src/pages/ObstacleGalleryPage'
import BoardCatalogPage from '../../../src/pages/BoardCatalogPage'
import SurferStudioPage from '../../../src/pages/SurferStudioPage'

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
export default function StudioReview({ initialPath, technicalReview = true }) {
    const [storage] = useState(createReviewStorage)
    return <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
            {technicalReview && <>
                <Route path="/obstacles" element={<ObstacleGalleryPage/>}/>
                <Route path="/catalog" element={<BoardCatalogPage previewStorage={storage}/>}/>
                <Route path="/animations" element={<BoardCatalogPage animationStudio previewStorage={storage}/>}/>
                <Route path="/surfers" element={<SurferStudioPage previewStorage={storage} technicalReview/>}/>
            </>}
            <Route path="/customize" element={<SurferStudioPage previewStorage={storage} technicalReview={technicalReview}/>}/>
            <Route path="*" element={<main style={{ padding: 24 }}><h1>Storybook studio</h1><p>Choose another story in the sidebar to review player-facing screens.</p></main>}/>
        </Routes>
    </MemoryRouter>
}
