import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CBadge,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
} from '@coreui/react'
import devoirsService from '@/services/devoirs.service'

const AuditPage: React.FC = () => {
  const [lignes, setLignes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    devoirsService.getAudit()
      .then((res: any) => setLignes(Array.isArray(res?.data) ? res.data : (res?.data?.data ?? [])))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader>
              <strong>Journal d'audit</strong>
            </CCardHeader>
            <CCardBody>
              {loading ? (
                <div className="text-center p-4"><CSpinner color="primary" size="sm" /></div>
              ) : lignes.length === 0 ? (
                <p className="text-medium-emphasis">Aucune entrée dans le journal.</p>
              ) : (
                <CTable small hover responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>Date</CTableHeaderCell>
                      <CTableHeaderCell>Auteur</CTableHeaderCell>
                      <CTableHeaderCell>Rôle</CTableHeaderCell>
                      <CTableHeaderCell>Action</CTableHeaderCell>
                      <CTableHeaderCell>Ressource</CTableHeaderCell>
                      <CTableHeaderCell>Motif</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {lignes.map((l: any) => (
                      <CTableRow key={l.id}>
                        <CTableDataCell><small>{l.created_at?.slice(0, 16)}</small></CTableDataCell>
                        <CTableDataCell><small>{l.auteur_type} #{l.auteur_id}</small></CTableDataCell>
                        <CTableDataCell>
                          <CBadge color="light" textColor="dark" size="sm">{l.role_utilise}</CBadge>
                        </CTableDataCell>
                        <CTableDataCell><small>{l.action}</small></CTableDataCell>
                        <CTableDataCell>
                          <small>{l.ressource}{l.ressource_id ? ` #${l.ressource_id}` : ''}</small>
                        </CTableDataCell>
                        <CTableDataCell>
                          <small className="text-medium-emphasis">{l.motif ?? '—'}</small>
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

export default AuditPage
