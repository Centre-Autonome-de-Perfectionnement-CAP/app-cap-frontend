import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CBadge, CButton, CAlert,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
} from '@coreui/react'
import { useNavigate } from 'react-router-dom'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'

const MesSurveillances: React.FC = () => {
  const navigate  = useNavigate()
  const [devoirs, setDevoirs] = useState<Devoir[]>([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg]         = useState<string | null>(null)

  useEffect(() => {
    devoirsService.getDevoirs({ per_page: 50 })
      .then((res: any) => setDevoirs(res.data?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const signalerEmpechement = async (d: Devoir) => {
    const motif = prompt("Motif de l'empêchement :")
    if (!motif) return
    const surv = d.surveillances?.[0]
    if (!surv) return
    try {
      await devoirsService.signalerEmpechement(d.id, {
        agent_id: surv.agent_id, agent_type: surv.agent_type, motif,
      })
      setMsg('Empêchement signalé au Responsable Division.')
    } catch { setMsg("Erreur lors du signalement.") }
  }

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader><strong>Mes surveillances</strong></CCardHeader>
            <CCardBody>
              {msg && <CAlert color="info" dismissible onClose={() => setMsg(null)}>{msg}</CAlert>}
              {loading ? (
                <div className="text-center p-4"><CSpinner color="primary" size="sm" /></div>
              ) : devoirs.length === 0 ? (
                <p className="text-medium-emphasis">Aucune surveillance assignée.</p>
              ) : (
                <CTable small hover responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Devoir</CTableHeaderCell>
                      <CTableHeaderCell>Date</CTableHeaderCell>
                      <CTableHeaderCell>Heure</CTableHeaderCell>
                      <CTableHeaderCell>Statut</CTableHeaderCell>
                      <CTableHeaderCell>Actions</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {devoirs.map(d => (
                      <CTableRow key={d.id}>
                        <CTableDataCell><small>{d.intitule}</small></CTableDataCell>
                        <CTableDataCell><small>{d.date ?? '—'}</small></CTableDataCell>
                        <CTableDataCell><small>{d.heure_debut ?? '—'}</small></CTableDataCell>
                        <CTableDataCell>
                          <CBadge color={d.statut === 'planifie' ? 'info' : d.statut === 'en_cours' ? 'primary' : 'secondary'} size="sm">
                            {d.statut}
                          </CBadge>
                        </CTableDataCell>
                        <CTableDataCell className="d-flex gap-1">
                          {(d.statut === 'planifie' || d.statut === 'en_cours') && (
                            <CButton color="primary" size="sm"
                              onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.JOUR_J(d.id))}>
                              Jour J
                            </CButton>
                          )}
                          {d.statut === 'planifie' && (
                            <CButton color="warning" variant="outline" size="sm"
                              onClick={() => signalerEmpechement(d)}>
                              Empêchement
                            </CButton>
                          )}
                        </CTableDataCell>
                      </CTableRow>
                    ))}
                  </CTableBody>
                </CTable>
              )}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </>
  )
}

export default MesSurveillances
