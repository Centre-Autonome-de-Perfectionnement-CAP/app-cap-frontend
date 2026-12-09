import React, { useEffect, useState } from 'react'
import { CCard, CCardBody, CCardHeader, CSpinner, CRow, CCol } from '@coreui/react'
import devoirsService from '@/services/devoirs.service'
import type { DashboardIndicateurs } from '@/types/devoirs.types'

const KpiCard = ({ label, value }: { label: string; value: number | string | null }) => (
  <CCard className="text-center h-100">
    <CCardBody>
      <div className="fs-2 fw-bold">{value ?? '—'}</div>
      <div className="text-muted small">{label}</div>
    </CCardBody>
  </CCard>
)

const DashboardDivision: React.FC = () => {
  const [data, setData]     = useState<DashboardIndicateurs | null>(null)
  const [loading, setLoading] = useState(true)
  const du = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
  const au = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    devoirsService.getDashboard({ du, au })
      .then((res: any) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center py-5"><CSpinner /></div>
  if (!data) return null

  return (
    <div className="p-3">
      <h4 className="mb-3">Tableau de bord — 30 derniers jours</h4>
      <CRow className="g-3">
        <CCol xs={6} md={2}><KpiCard label="Total" value={data.total} /></CCol>
        <CCol xs={6} md={2}><KpiCard label="Validés" value={data.par_statut?.valide ?? 0} /></CCol>
        <CCol xs={6} md={2}><KpiCard label="Planifiés" value={data.par_statut?.planifie ?? 0} /></CCol>
        <CCol xs={6} md={2}><KpiCard label="Empêchements" value={data.surveillance.empechements} /></CCol>
        <CCol xs={6} md={2}><KpiCard label="Taux dépôt NSV" value={`${data.non_surveille.taux_depot}%`} /></CCol>
        <CCol xs={6} md={2}><KpiCard label="Délai validation" value={data.delai_moyen_heures ? `${data.delai_moyen_heures}h` : '—'} /></CCol>
      </CRow>
    </div>
  )
}

export default DashboardDivision
