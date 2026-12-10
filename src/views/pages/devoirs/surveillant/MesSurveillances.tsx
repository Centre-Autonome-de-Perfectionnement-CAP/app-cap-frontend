import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CBadge, CButton,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
  CModal, CModalBody, CModalFooter, CModalHeader,
  CFormTextarea,
} from '@coreui/react'
import { useNavigate } from 'react-router-dom'
import { showError, showSuccess, friendlyError } from '@/components/common/ActionResult'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'

const MesSurveillances: React.FC = () => {
  const navigate = useNavigate()

  const [devoirs, setDevoirs]           = useState<Devoir[]>([])
  const [loading, setLoading]           = useState(true)
  const [empModal, setEmpModal]         = useState<Devoir | null>(null)
  const [motifEmp, setMotifEmp]         = useState('')
  const [busy, setBusy]                 = useState(false)

  useEffect(() => {
    devoirsService.getDevoirs({ per_page: 50 })
      .then((res: any) => setDevoirs(Array.isArray(res?.data) ? res.data : (res?.data?.data ?? [])))
      .catch((err: any) => showError('Chargement impossible', friendlyError(err)))
      .finally(() => setLoading(false))
  }, [])

  const confirmerEmpechement = async () => {
    if (!empModal) return
    if (!motifEmp.trim()) { showError('Champ obligatoire', 'Le motif est obligatoire.'); return }
    const surv = empModal.surveillances?.[0]
    if (!surv) return
    setBusy(true)
    try {
      await devoirsService.signalerEmpechement(empModal.id, {
        agent_id: surv.agent_id,
        agent_type: surv.agent_type,
        motif: motifEmp,
      })
      await showSuccess('Empêchement signalé', 'Le Responsable Division a été alerté et proposera un remplaçant.')
      setEmpModal(null)
    } catch (err) { showError('Erreur', friendlyError(err)) }
    finally { setBusy(false) }
  }

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader><strong>Mes surveillances</strong></CCardHeader>
            <CCardBody>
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
                              onClick={() => { setEmpModal(d); setMotifEmp('') }}>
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

      {/* Modal de saisie du motif d'empêchement */}
      <CModal visible={empModal !== null} onClose={() => setEmpModal(null)}>
        <CModalHeader>Signaler un empêchement</CModalHeader>
        <CModalBody>
          <p className="text-medium-emphasis small mb-3">
            Le Responsable Division sera alerté et vous proposera un remplaçant.
          </p>
          <CFormTextarea rows={3} placeholder="Motif de l'empêchement (obligatoire)..."
            value={motifEmp} onChange={e => setMotifEmp(e.target.value)} />
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setEmpModal(null)}>Annuler</CButton>
          <CButton color="warning" disabled={busy} onClick={confirmerEmpechement}>
            {busy ? <CSpinner size="sm" /> : 'Confirmer l\'empêchement'}
          </CButton>
        </CModalFooter>
      </CModal>
    </>
  )
}

export default MesSurveillances
