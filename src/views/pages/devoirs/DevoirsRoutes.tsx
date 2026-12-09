import React, { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { CSpinner } from '@coreui/react'

// ── Lazy imports ─────────────────────────────────────────────────────────
const DevoirsDashboard       = lazy(() => import('./DevoirsDashboard'))
const MesDevoirs             = lazy(() => import('./enseignant/MesDevoirs'))
const NouveauDevoir          = lazy(() => import('./enseignant/NouveauDevoir'))
const DevoirDetail           = lazy(() => import('./enseignant/DevoirDetail'))
const AValider               = lazy(() => import('./division/AValider'))
const CalendrierDivision     = lazy(() => import('./division/CalendrierDivision'))
const DashboardDivision      = lazy(() => import('./division/DashboardDivision'))
const AffectationSurveillants = lazy(() => import('./division/AffectationSurveillants'))
const MesSurveillances       = lazy(() => import('./surveillant/MesSurveillances'))
const JourJ                  = lazy(() => import('./surveillant/JourJ'))
const CalendrierPage         = lazy(() => import('./CalendrierPage'))
const AuditPage              = lazy(() => import('./AuditPage'))

const Fallback = () => (
  <div className="d-flex justify-content-center align-items-center" style={{ minHeight: 200 }}>
    <CSpinner color="primary" />
  </div>
)

const DevoirsRoutes = () => (
  <Suspense fallback={<Fallback />}>
    <Routes>
      <Route index element={<DevoirsDashboard />} />
      <Route path="dashboard" element={<DevoirsDashboard />} />
      <Route path="calendrier" element={<CalendrierPage />} />
      <Route path="audit" element={<AuditPage />} />

      {/* Enseignant */}
      <Route path="mes-devoirs" element={<MesDevoirs />} />
      <Route path="nouveau" element={<NouveauDevoir />} />
      <Route path=":id" element={<DevoirDetail />} />
      <Route path=":id/modifier" element={<NouveauDevoir />} />

      {/* Responsable Division */}
      <Route path="validation/file" element={<AValider />} />
      <Route path="validation/calendrier" element={<CalendrierDivision />} />
      <Route path="kpi" element={<DashboardDivision />} />
      <Route path=":id/surveillants" element={<AffectationSurveillants />} />

      {/* Surveillant */}
      <Route path="mes-surveillances" element={<MesSurveillances />} />
      <Route path=":id/jour-j" element={<JourJ />} />
    </Routes>
  </Suspense>
)

export default DevoirsRoutes
