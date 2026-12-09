import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow, CSpinner, CBadge,
} from '@coreui/react'
import { useAuth } from '@/contexts'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'
import { useNavigate } from 'react-router-dom'
import { FRONTEND_ROUTES } from '@/constants'

const StatutBadge = ({ statut }: { statut: string }) => {
  const color: Record<string, string> = {
    brouillon: 'secondary', soumis: 'warning', valide: 'success',
    rejete: 'danger', planifie: 'info', en_cours: 'primary',
    termine: 'dark', cloture: 'dark', reporte: 'warning', annule: 'danger',
  }
  return <CBadge color={color[statut] ?? 'secondary'}>{statut}</CBadge>
}

const DevoirsDashboard: React.FC = () => {
  const { role } = useAuth()
  const navigate  = useNavigate()
  const [devoirs, setDevoirs]   = useState<Devoir[]>([])
  const [loading, setLoading]   = useState(true)

  useEffect(() => {
    devoirsService.getDevoirs({ per_page: 5 })
      .then((res: any) => setDevoirs(res.data?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="p-3">
      <h4 className="mb-3">CAP Devoirs</h4>

      <CRow className="g-3 mb-4">
        <CCol xs={12} md={4}>
          <CCard className="h-100" role="button"
            onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.MES_DEVOIRS)}
            style={{ cursor: 'pointer' }}>
            <CCardBody className="text-center py-4">
              <div className="fs-1">📋</div>
              <div className="mt-2 fw-semibold">Mes devoirs</div>
            </CCardBody>
          </CCard>
        </CCol>
        <CCol xs={12} md={4}>
          <CCard className="h-100" role="button"
            onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.CALENDRIER)}
            style={{ cursor: 'pointer' }}>
            <CCardBody className="text-center py-4">
              <div className="fs-1">📅</div>
              <div className="mt-2 fw-semibold">Calendrier</div>
            </CCardBody>
          </CCard>
        </CCol>
        {(role === 'chef-division' || role === 'responsable-division' || role === 'admin') && (
          <CCol xs={12} md={4}>
            <CCard className="h-100" role="button"
              onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.A_VALIDER)}
              style={{ cursor: 'pointer' }}>
              <CCardBody className="text-center py-4">
                <div className="fs-1">✅</div>
                <div className="mt-2 fw-semibold">À valider</div>
              </CCardBody>
            </CCard>
          </CCol>
        )}
      </CRow>

      <CCard>
        <CCardHeader><strong>Derniers devoirs</strong></CCardHeader>
        <CCardBody>
          {loading ? (
            <div className="text-center py-3"><CSpinner size="sm" /></div>
          ) : devoirs.length === 0 ? (
            <p className="text-muted mb-0">Aucun devoir pour le moment.</p>
          ) : (
            <table className="table table-sm table-hover mb-0">
              <thead>
                <tr>
                  <th>Intitulé</th>
                  <th>Type</th>
                  <th>Date</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {devoirs.map(d => (
                  <tr key={d.id} style={{ cursor: 'pointer' }}
                    onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.DETAIL(d.id))}>
                    <td>{d.intitule}</td>
                    <td>{d.type === 'surveille' ? 'Surveillé' : 'Non surveillé'}</td>
                    <td>{d.date ?? '—'}</td>
                    <td><StatutBadge statut={d.statut} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CCardBody>
      </CCard>
    </div>
  )
}

export default DevoirsDashboard
