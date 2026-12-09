import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CSpinner, CBadge, CButton,
  CNav, CNavItem, CNavLink, CTabContent, CTabPane,
} from '@coreui/react'
import { useNavigate } from 'react-router-dom'
import devoirsService from '@/services/devoirs.service'
import type { Devoir, DevoirStatut } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'

const STATUT_COLOR: Record<string, string> = {
  brouillon: 'secondary', soumis: 'warning', valide: 'success',
  rejete: 'danger', planifie: 'info', en_cours: 'primary',
  termine: 'dark', cloture: 'dark', reporte: 'warning', annule: 'danger',
}

const ONGLETS: { key: string; label: string }[] = [
  { key: 'actifs',   label: 'En cours' },
  { key: 'passes',   label: 'Passés' },
  { key: 'tous',     label: 'Tous' },
]

const MesDevoirs: React.FC = () => {
  const navigate = useNavigate()
  const [onglet, setOnglet] = useState('actifs')
  const [devoirs, setDevoirs] = useState<Devoir[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    const params: Record<string, any> = {}
    if (onglet === 'actifs') params.statut = 'planifie,en_cours,soumis,valide'
    if (onglet === 'passes') params.statut = 'termine,cloture,annule'
    devoirsService.getDevoirs(params)
      .then((res: any) => setDevoirs(res.data?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [onglet])

  return (
    <div className="p-3">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0">Mes devoirs</h4>
        <CButton color="primary" size="sm" onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.NOUVEAU)}>
          + Nouveau devoir
        </CButton>
      </div>

      <CNav variant="tabs" className="mb-3">
        {ONGLETS.map(o => (
          <CNavItem key={o.key}>
            <CNavLink active={onglet === o.key} onClick={() => setOnglet(o.key)} style={{ cursor: 'pointer' }}>
              {o.label}
            </CNavLink>
          </CNavItem>
        ))}
      </CNav>

      <CCard>
        <CCardBody>
          {loading ? (
            <div className="text-center py-4"><CSpinner /></div>
          ) : devoirs.length === 0 ? (
            <p className="text-muted mb-0">Aucun devoir dans cet onglet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead>
                  <tr><th>Intitulé</th><th>Matière</th><th>Type</th><th>Date</th><th>Statut</th><th></th></tr>
                </thead>
                <tbody>
                  {devoirs.map(d => (
                    <tr key={d.id}>
                      <td>{d.intitule}</td>
                      <td>{d.matiere?.libelle ?? '—'}</td>
                      <td>{d.type === 'surveille' ? '🏫 Surveillé' : '📤 Non surveillé'}</td>
                      <td>{d.date ?? '—'}</td>
                      <td><CBadge color={STATUT_COLOR[d.statut] ?? 'secondary'}>{d.statut}</CBadge></td>
                      <td>
                        <CButton size="sm" color="light" variant="outline"
                          onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.DETAIL(d.id))}>
                          Voir
                        </CButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CCardBody>
      </CCard>
    </div>
  )
}

export default MesDevoirs
