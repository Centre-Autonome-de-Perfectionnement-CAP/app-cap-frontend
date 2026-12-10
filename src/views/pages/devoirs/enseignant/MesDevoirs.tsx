import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CBadge, CButton,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
  CNav, CNavItem, CNavLink,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilPlus } from '@coreui/icons'
import Select from 'react-select'
import { useNavigate } from 'react-router-dom'
import { useToast } from '@/contexts'
import devoirsService from '@/services/devoirs.service'
import useAnneeAcademiqueDevoirs from '../hooks/useAnneeAcademiqueDevoirs'
import type { Devoir } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'

const STATUT_COLOR: Record<string, string> = {
  brouillon: 'secondary', soumis: 'warning', valide: 'success',
  rejete: 'danger', planifie: 'info', en_cours: 'primary',
  termine: 'dark', cloture: 'dark', reporte: 'warning', annule: 'danger',
}

const MesDevoirs: React.FC = () => {
  const navigate = useNavigate()
  const [onglet, setOnglet]   = useState(0)
  const [devoirs, setDevoirs] = useState<Devoir[]>([])
  const [loading, setLoading] = useState(true)
  const { anneeSelectionnee, setAnneeSelectionnee, options: anneeOptions } = useAnneeAcademiqueDevoirs()

  useEffect(() => {
    setLoading(true)
    const params: Record<string, any> = {}
    if (onglet === 0) params.statut = 'brouillon,soumis,valide,planifie,en_cours'
    if (onglet === 1) params.statut = 'termine,cloture,annule,rejete'
    if (anneeSelectionnee) params.annee_academique_id = anneeSelectionnee
    devoirsService.getDevoirs(params)
      .then((res: any) => setDevoirs(Array.isArray(res?.data) ? res.data : (res?.data?.data ?? [])))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [onglet, anneeSelectionnee])

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <strong>Mes devoirs</strong>
              <div className="d-flex align-items-center gap-2">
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
                <CButton color="primary" size="sm" onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.NOUVEAU)}>
                  <CIcon icon={cilPlus} className="me-1" />Nouveau devoir
                </CButton>
              </div>
            </CCardHeader>
            <CCardBody>
              <CNav variant="tabs" className="mb-3">
                <CNavItem>
                  <CNavLink active={onglet === 0} onClick={() => setOnglet(0)} style={{ cursor: 'pointer' }}>
                    En cours
                  </CNavLink>
                </CNavItem>
                <CNavItem>
                  <CNavLink active={onglet === 1} onClick={() => setOnglet(1)} style={{ cursor: 'pointer' }}>
                    Passés
                  </CNavLink>
                </CNavItem>
              </CNav>

              {loading ? (
                <div className="text-center p-4"><CSpinner color="primary" size="sm" /></div>
              ) : devoirs.length === 0 ? (
                <p className="text-medium-emphasis">Aucun devoir dans cet onglet.</p>
              ) : (
                <CTable small hover responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Intitulé</CTableHeaderCell>
                      <CTableHeaderCell>Matière</CTableHeaderCell>
                      <CTableHeaderCell>Type</CTableHeaderCell>
                      <CTableHeaderCell>Date</CTableHeaderCell>
                      <CTableHeaderCell>Statut</CTableHeaderCell>
                      <CTableHeaderCell></CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {devoirs.map(d => (
                      <CTableRow key={d.id}>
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
                        <CTableDataCell>
                          <CButton
                            color="primary"
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.DETAIL(d.id))}
                          >
                            Voir
                          </CButton>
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

export default MesDevoirs
