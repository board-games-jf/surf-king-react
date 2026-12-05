import React from 'react'
import { HashRouter as Router, Route, Routes, Navigate } from 'react-router-dom'
// import AiPage from './pages/Ai'

import ErrorPage from './pages/Error'
import { isLocalDevelopment } from './localDevelopment'
import RulesPage from './pages/RulesPage'
import LocalPage from './pages/LocalPage'
import SurferStudioPage from './pages/SurferStudioPage'
import OnlineAuthRoute from './auth/OnlineAuthRoute'

const AppRoutes = () => (
    // Hash router is used because of github-pages issues with browser router
    <Router>
        <Routes>
            <Route exact path="/" element={<OnlineAuthRoute />} />
            {/* <Route path="/ai" element={<AiPage />} /> */}
            <Route path="/local" element={isLocalDevelopment() ? <LocalPage /> : <Navigate to="/" replace />} />
            <Route path="/rules" element={<RulesPage />} />
            <Route path="/customize" element={<SurferStudioPage technicalReview={false} />} />
            <Route path="/online" element={<OnlineAuthRoute />} />
            <Route path="*" element={<ErrorPage />} />
        </Routes>
    </Router>
)

export default AppRoutes
