import React, { useEffect, useState } from 'react'
import { CCard, CCardBody, CCardHeader, CSpinner, CBadge } from '@coreui/react'
import devoirsService from '@/services/devoirs.service'

const AuditPage: React.FC = () => {
  const [lignes, setLignes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    devoirsService.getAudit()
      .then((res: any) => setLignes(res.data?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <CCard>
      <CCardHeader><strong>Journal d'audit</strong></CCardHeader>
      <CCardBody>
        {loading ? (
          <div className="text-center py-4"><CSpinner /></div>
        ) : lignes.length === 0 ? (
          <p className="text-muted mb-0">Aucune entrée.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm table-hover mb-0">
              <thead><tr><th>Date</th><th>Auteur</th><th>Rôle</th><th>Action</th><th>Ressource</th><th>Motif</th></tr></thead>
              <tbody>
                {lignes.map((l: any) => (
                  <tr key={l.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{l.created_at?.slice(0, 16)}</td>
                    <td>{l.auteur_type} #{l.auteur_id}</td>
                    <td><CBadge color="light" textColor="dark">{l.role_utilise}</CBadge></td>
                    <td>{l.action}</td>
                    <td>{l.ressource} {l.ressource_id ? `#${l.ressource_id}` : ''}</td>
                    <td className="text-muted">{l.motif ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CCardBody>
    </CCard>
  )
}

export default AuditPage
