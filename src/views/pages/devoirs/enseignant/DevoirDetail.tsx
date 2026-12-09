import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  CCard, CCardBody, CCardHeader, CSpinner, CBadge, CButton,
  CRow, CCol, CAlert,
} from '@coreui/react'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'
import { useAuth } from '@/contexts'

const COLOR: Record<string, string> = {
  brouillon: 'secondary', soumis: 'warning', valide: 'success',
  rejete: 'danger', planifie: 'info', en_cours: 'primary',
  termine: 'dark', cloture: 'dark', reporte: 'warning', annule: 'danger',
}

const DevoirDetail: React.FC = () => {
  const { id }  = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { role } = useAuth()
  const [devoir, setDevoir] = useState<Devoir | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    devoirsService.getDevoir(Number(id))
      .then((res: any) => setDevoir(res.data?.data ?? null))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="text-center py-5"><CSpinner /></div>
  if (!devoir)  return <CAlert color="danger">Devoir introuvable.</CAlert>

  const isEditable = devoir.statut === 'brouillon' || devoir.statut === 'rejete'

  return (
    <div className="p-3">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0">{devoir.intitule}</h4>
        <CBadge color={COLOR[devoir.statut] ?? 'secondary'} className="fs-6">{devoir.statut}</CBadge>
      </div>

      {devoir.motif_refus && (
        <CAlert color="danger" className="mb-3">
          <strong>Motif de refus :</strong> {devoir.motif_refus}
        </CAlert>
      )}

      <CRow className="g-3 mb-3">
        <CCol xs={12} md={6}>
          <CCard className="h-100">
            <CCardHeader>Informations</CCardHeader>
            <CCardBody>
              <p><strong>Type :</strong> {devoir.type === 'surveille' ? 'Surveillé' : 'Non surveillé'}</p>
              <p><strong>Nature :</strong> {devoir.nature}</p>
              <p><strong>Matière :</strong> {devoir.matiere?.libelle ?? '—'}</p>
              <p><strong>Enseignant :</strong> {devoir.enseignant?.nom ?? '—'}</p>
              {devoir.date && <p><strong>Date :</strong> {devoir.date} à {devoir.heure_debut ?? '—'} ({devoir.duree_minutes} min)</p>}
              {devoir.date_limite && <p><strong>Date limite :</strong> {devoir.date_limite}</p>}
            </CCardBody>
          </CCard>
        </CCol>
        <CCol xs={12} md={6}>
          <CCard className="h-100">
            <CCardHeader>Historique des statuts</CCardHeader>
            <CCardBody>
              {!devoir.historique?.length ? (
                <p className="text-muted mb-0">Aucun historique.</p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {devoir.historique.map((h, i) => (
                    <li key={i} className="mb-1 small">
                      <CBadge color={COLOR[h.statut_apres] ?? 'secondary'}>{h.statut_apres}</CBadge>
                      <span className="ms-2 text-muted">{h.le?.slice(0, 16)} — {h.role}</span>
                      {h.motif && <span className="ms-2 fst-italic">« {h.motif} »</span>}
                    </li>
                  ))}
                </ul>
              )}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      <div className="d-flex gap-2 flex-wrap">
        {isEditable && (
          <CButton color="primary" onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.MODIFIER(devoir.id))}>
            ✏️ Modifier
          </CButton>
        )}
        {devoir.statut === 'termine' && (
          <CButton color="success" variant="outline"
            onClick={() => devoirsService.preparerNotes(devoir.id).then(() => alert('Évaluation créée dans CAP Notes'))}>
            📊 Lancer saisie Notes
          </CButton>
        )}
        {(devoir.statut === 'planifie' || devoir.statut === 'en_cours') && (
          <CButton color="info" variant="outline" onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.JOUR_J(devoir.id))}>
            🏫 Jour J
          </CButton>
        )}
        <CButton color="light" onClick={() => navigate(-1)}>← Retour</CButton>
      </div>
    </div>
  )
}

export default DevoirDetail
