import React, { useEffect, useState } from 'react'
import { CCard, CCardBody, CCardHeader, CCol, CRow, CSpinner, CWidgetStatsF } from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilTask, cilCheckCircle, cilCalendar, cilPeople, cilClock } from '@coreui/icons'
import devoirsService from '@/services/devoirs.service'
import type { DashboardIndicateurs } from '@/types/devoirs.types'

const DashboardDivision: React.FC = () => {
  const [data, setData]       = useState<DashboardIndicateurs | null>(null)
  const [loading, setLoading] = useState(true)
  const du = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10)
  const au = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    devoirsService.getDashboard({ du, au })
      .then((res: any) => setData(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="text-center p-4"><CSpinner color="primary" /></div>
  if (!data)   return null

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader><strong>Tableau de bord — 30 derniers jours</strong></CCardHeader>
            <CCardBody>
              <p className="text-medium-emphasis">Indicateurs de suivi de la division</p>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
      <CRow>
        <CCol sm={6} lg={2}>
          <CWidgetStatsF className="mb-3" color="primary" icon={<CIcon icon={cilTask} height={24} />} title="Total" value={String(data.total)} />
        </CCol>
        <CCol sm={6} lg={2}>
          <CWidgetStatsF className="mb-3" color="success" icon={<CIcon icon={cilCheckCircle} height={24} />} title="Validés" value={String(data.par_statut?.valide ?? 0)} />
        </CCol>
        <CCol sm={6} lg={2}>
          <CWidgetStatsF className="mb-3" color="info" icon={<CIcon icon={cilCalendar} height={24} />} title="Planifiés" value={String(data.par_statut?.planifie ?? 0)} />
        </CCol>
        <CCol sm={6} lg={2}>
          <CWidgetStatsF className="mb-3" color="warning" icon={<CIcon icon={cilPeople} height={24} />} title="Empêchements" value={String(data.surveillance.empechements)} />
        </CCol>
        <CCol sm={6} lg={2}>
          <CWidgetStatsF className="mb-3" color="success" icon={<CIcon icon={cilTask} height={24} />} title="Taux dépôt NSV" value={`${data.non_surveille.taux_depot}%`} />
        </CCol>
        <CCol sm={6} lg={2}>
          <CWidgetStatsF className="mb-3" color="secondary" icon={<CIcon icon={cilClock} height={24} />} title="Délai validation" value={data.delai_moyen_heures ? `${data.delai_moyen_heures}h` : '—'} />
        </CCol>
      </CRow>
    </>
  )
}

export default DashboardDivision
