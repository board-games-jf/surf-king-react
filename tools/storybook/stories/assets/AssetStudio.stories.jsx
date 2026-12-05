import React from 'react'
import StudioReview from '../../preview/StudioReview'

export default {
    title: 'Assets & Studio/3D library',
    parameters: { layout: 'fullscreen', docs: { description: { component: 'Live development-only model, rig, board and animation tools from the application. No duplicated geometry or game session. Appearance saves use in-memory storage, and links navigate only within this isolated review router. Technical tools are reachable through this development-only review router, not through application hash routes.' } } },
    render: args => <StudioReview key={args.initialPath} {...args}/>,
    argTypes: { initialPath: { control: false } },
}
export const Obstacles = { args: { initialPath: '/obstacles' } }
export const SurfersAndBoards = { name: 'Surfers, boards, poses and hands', args: { initialPath: '/customize' } }
export const BoardCatalog = { name: 'Board catalog', args: { initialPath: '/catalog' } }
export const AnimationStudio = { name: 'Animation studio and effects', args: { initialPath: '/animations' } }
