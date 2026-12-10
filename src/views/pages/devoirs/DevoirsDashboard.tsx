import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader,
  CCol, CRow, CSpinner, CBadge,
  CWidgetStatsF,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import {
  cilTask, cilCalendar, cilCheckCircle,
  cilPeople, cilXCircle, cilClock,
  cilList, cilSpeedometer,
} from '@coreui/icons'
import Select from 'react-select'
import { useNavigate } from 'react-router-dom'
import useAnneeAcademiqueDevoirs from './hooks/useAnneeAcademiqueDevoirs'
import devoirsService from '@/services/devoirs.service'
import { FRONTEND_ROUTES } from '@/constants'
import type { Devoir } from '@/types/devoirs.types'

const STATUT_COLOR: Record<string, string> = {
  brouillon: 'secondary',
  soumis:    'warning',
  valide:    'success',
  rejete:    'danger',
  planifie:  'info',
  en_cours:  'primary',
  termine:   'dark',
  cloture:   'dark',
  reporte:   'warning',
  annule:    'danger',
}

const DevoirsDashboard: React.FC = () => {
  const navigate = useNavigate()
  const [devoirs, setDevoirs]   = useState<Devoir[]>([])
  const [loading, setLoading]   = useState(true)
  const { anneeSelectionnee, setAnneeSelectionnee, options: anneeOptions } = useAnneeAcademiqueDevoirs()

  useEffect(() => {
    setLoading(true)
    const params: Record<string, any> = { per_page: 5 }
    if (anneeSelectionnee) params.annee_academique_id = anneeSelectionnee
    devoirsService.getDevoirs(params)
      .then((res: any) => setDevoirs(Array.isArray(res?.data) ? res.data : (res?.data?.data ?? [])))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [anneeSelectionnee])

  const soumis    = devoirs.filter(d => d.statut === 'soumis').length
  const valides   = devoirs.filter(d => d.statut === 'valide').length
  const planifies = devoirs.filter(d => d.statut === 'planifie').length
  const enCours   = devoirs.filter(d => d.statut === 'en_cours').length

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <strong>Tableau de bord - CAP Devoirs</strong>
              <div style={{ minWidth: 220 }}>
                <Select
                  options={anneeOptions}
                  value={anneeOptions.find(o => o.value === anneeSelectionnee) ?? anneeOptions[0]}
                  onChange={o => setAnneeSelectionnee(o?.value ?? null)}
                  placeholder="Année académique"
                  isSearchable={false}
                  styles={{ control: (b) => ({ ...b, minHeight: 32, fontSize: 13 }) }}
                />
              </div>
            </CCardHeader>
            <CCardBody>
              <p className="text-medium-emphasis">
                Bienvenue sur le module de gestion des devoirs
              </p>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      {loading ? (
        <div className="text-center p-4">
          <CSpinner color="primary" />
        </div>
      ) : (
        <CRow>
          <CCol sm={6} lg={3}>
            <CWidgetStatsF
              className="mb-3"
              color="warning"
              icon={<CIcon icon={cilTask} height={24} />}
              title="Soumis"
              value={soumis.toString()}
              footer={
                <span
                  className="text-white text-decoration-none"
                  style={{ cursor: 'pointer' }}
                  onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.A_VALIDER)}
                >
                  Voir la file
                </span>
              }
            />
          </CCol>
          <CCol sm={6} lg={3}>
            <CWidgetStatsF
              className="mb-3"
              color="success"
              icon={<CIcon icon={cilCheckCircle} height={24} />}
              title="Validés"
              value={valides.toString()}
            />
          </CCol>
          <CCol sm={6} lg={3}>
            <CWidgetStatsF
              className="mb-3"
              color="info"
              icon={<CIcon icon={cilCalendar} height={24} />}
              title="Planifiés"
              value={planifies.toString()}
            />
          </CCol>
          <CCol sm={6} lg={3}>
            <CWidgetStatsF
              className="mb-3"
              color="primary"
              icon={<CIcon icon={cilClock} height={24} />}
              title="En cours"
              value={enCours.toString()}
            />
          </CCol>
        </CRow>
      )}

      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader>
              <strong>Derniers devoirs</strong>
            </CCardHeader>
            <CCardBody>
              {loading ? (
                <div className="text-center p-3">
                  <CSpinner size="sm" />
                </div>
              ) : devoirs.length === 0 ? (
                <p className="text-medium-emphasis">Aucun devoir pour le moment.</p>
              ) : (
                <CTable small hover>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Intitulé</CTableHeaderCell>
                      <CTableHeaderCell>Matière</CTableHeaderCell>
                      <CTableHeaderCell>Type</CTableHeaderCell>
                      <CTableHeaderCell>Date</CTableHeaderCell>
                      <CTableHeaderCell>Statut</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {devoirs.map(d => (
                      <CTableRow
                        key={d.id}
                        style={{ cursor: 'pointer' }}
                        onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.DETAIL(d.id))}
                      >
                        <CTableDataCell><small>{d.intitule}</small></CTableDataCell>
                        <CTableDataCell><small>{d.matiere?.libelle ?? '—'}</small></CTableDataCell>
                        <CTableDataCell>
                          <small>{d.type === 'surveille' ? 'Surveillé' : 'Non surveillé'}</small>
                        </CTableDataCell>
                        <CTableDataCell><small>{d.date ?? '—'}</small></CTableDataCell>
                        <CTableDataCell>
                          <CBadge color={STATUT_COLOR[d.statut] ?? 'secondary'} size="sm">
                            {d.statut}
                          </CBadge>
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

export default DevoirsDashboard
