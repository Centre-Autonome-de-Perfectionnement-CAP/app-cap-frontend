import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CBadge, CButton, CAlert,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilArrowLeft, cilPencil, cilNotes } from '@coreui/icons'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'

const STATUT_COLOR: Record<string, string> = {
  brouillon: 'secondary', soumis: 'warning', valide: 'success',
  rejete: 'danger', planifie: 'info', en_cours: 'primary',
  termine: 'dark', cloture: 'dark', reporte: 'warning', annule: 'danger',
}

const DevoirDetail: React.FC = () => {
  const { id }   = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [devoir, setDevoir]   = useState<Devoir | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    devoirsService.getDevoir(Number(id))
      .then((res: any) => setDevoir(res?.data ?? null))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="text-center p-4"><CSpinner color="primary" /></div>
  if (!devoir) return <CAlert color="danger">Devoir introuvable.</CAlert>

  const isEditable = devoir.statut === 'brouillon' || devoir.statut === 'rejete'

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center">
              <strong>{devoir.intitule}</strong>
              <CBadge color={STATUT_COLOR[devoir.statut] ?? 'secondary'}>
                {devoir.statut}
              </CBadge>
            </CCardHeader>
            <CCardBody>
              {devoir.motif_refus && (
                <CAlert color="danger" className="mb-3">
                  <strong>Motif de refus :</strong> {devoir.motif_refus}
                </CAlert>
              )}

              <CRow className="mb-3">
                <CCol md={6}>
                  <table className="table table-sm">
                    <tbody>
                      <tr><td className="fw-semibold" style={{ width: 150 }}>Type</td><td>{devoir.type === 'surveille' ? 'Surveillé' : 'Non surveillé'}</td></tr>
                      <tr><td className="fw-semibold">Nature</td><td>{devoir.nature}</td></tr>
                      <tr><td className="fw-semibold">Matière</td><td>{devoir.matiere?.libelle ?? (devoir.matiere?.id ? `Matière #${devoir.matiere.id}` : '—')}</td></tr>
                      <tr><td className="fw-semibold">Enseignant</td><td>{devoir.enseignant?.nom ?? (devoir.enseignant?.id ? `Enseignant #${devoir.enseignant.id}` : '—')}</td></tr>
                      {devoir.date && <tr><td className="fw-semibold">Date</td><td>{devoir.date} {devoir.heure_debut ?? ''} {devoir.duree_minutes ? `(${devoir.duree_minutes} min)` : ''}</td></tr>}
                      {devoir.date_limite && <tr><td className="fw-semibold">Date limite</td><td>{devoir.date_limite}</td></tr>}
                    </tbody>
                  </table>
                </CCol>

                {devoir.historique && devoir.historique.length > 0 && (
                  <CCol md={6}>
                    <p className="fw-semibold mb-2">Historique des statuts</p>
                    <CTable small>
                      <CTableHead>
                        <CTableRow>
                          <CTableHeaderCell>Statut</CTableHeaderCell>
                          <CTableHeaderCell>Rôle</CTableHeaderCell>
                          <CTableHeaderCell>Date</CTableHeaderCell>
                        </CTableRow>
                      </CTableHead>
                      <CTableBody>
                        {devoir.historique.map((h, i) => (
                          <CTableRow key={i}>
                            <CTableDataCell>
                              <CBadge color={STATUT_COLOR[h.statut_apres] ?? 'secondary'} size="sm">
                                {h.statut_apres}
                              </CBadge>
                            </CTableDataCell>
                            <CTableDataCell><small>{h.role}</small></CTableDataCell>
                            <CTableDataCell><small>{h.le?.slice(0, 16)}</small></CTableDataCell>
                          </CTableRow>
                        ))}
                      </CTableBody>
                    </CTable>
                  </CCol>
                )}
              </CRow>

              <div className="d-flex gap-2 flex-wrap">
                <CButton color="secondary" variant="ghost" size="sm" onClick={() => navigate(-1)}>
                  <CIcon icon={cilArrowLeft} className="me-1" />Retour
                </CButton>
                {isEditable && (
                  <CButton color="primary" size="sm" onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.MODIFIER(devoir.id))}>
                    <CIcon icon={cilPencil} className="me-1" />Modifier
                  </CButton>
                )}
                {devoir.statut === 'termine' && (
                  <CButton color="success" size="sm" variant="outline"
                    onClick={() => devoirsService.preparerNotes(devoir.id)}>
                    <CIcon icon={cilNotes} className="me-1" />Lancer saisie Notes
                  </CButton>
                )}
              </div>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </>
  )
}

export default DevoirDetail
