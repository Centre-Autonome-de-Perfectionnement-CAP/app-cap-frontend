import React, { useEffect, useState } from 'react'
import { CCard, CCardBody, CCardHeader, CSpinner, CBadge, CButton, CAlert } from '@coreui/react'
import { useNavigate } from 'react-router-dom'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'

const MesSurveillances: React.FC = () => {
  const navigate = useNavigate()
  const [devoirs, setDevoirs] = useState<Devoir[]>([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    // Récupérer les devoirs où je suis surveillant
    devoirsService.getDevoirs({ per_page: 50 })
      .then((res: any) => {
        const all: Devoir[] = res.data?.data ?? []
        // Filtrer ceux avec une surveillance assignée (côté API, le filtre est fait par rôle)
        setDevoirs(all)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const signalerEmpechement = async (d: Devoir) => {
    const motif = prompt('Motif de l\'empêchement :')
    if (!motif) return
    const surv = d.surveillances?.[0]
    if (!surv) return
    try {
      await devoirsService.signalerEmpechement(d.id, {
        agent_id: surv.agent_id,
        agent_type: surv.agent_type,
        motif,
      })
      setMsg('Empêchement signalé au Responsable Division.')
    } catch { setMsg('Erreur lors du signalement.') }
  }

  return (
    <div className="p-3">
      <h4 className="mb-3">Mes surveillances</h4>
      {msg && <CAlert color="info" dismissible onClose={() => setMsg(null)}>{msg}</CAlert>}
      <CCard>
        <CCardHeader>Surveillances à venir et passées</CCardHeader>
        <CCardBody>
          {loading ? (
            <div className="text-center py-4"><CSpinner /></div>
          ) : devoirs.length === 0 ? (
            <p className="text-muted mb-0">Aucune surveillance assignée.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead>
                  <tr><th>Devoir</th><th>Date</th><th>Heure</th><th>Salle</th><th>Statut</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {devoirs.map(d => (
                    <tr key={d.id}>
                      <td>{d.intitule}</td>
                      <td>{d.date ?? '—'}</td>
                      <td>{d.heure_debut ?? '—'}</td>
                      <td>{d.salles?.[0] ? `Salle #${d.salles[0].id}` : '—'}</td>
                      <td><CBadge color={d.statut === 'planifie' ? 'info' : d.statut === 'en_cours' ? 'primary' : 'secondary'}>{d.statut}</CBadge></td>
                      <td className="d-flex gap-1">
                        {(d.statut === 'planifie' || d.statut === 'en_cours') && (
                          <CButton size="sm" color="primary"
                            onClick={() => navigate(FRONTEND_ROUTES.DEVOIRS.JOUR_J(d.id))}>
                            🏫 Jour J
                          </CButton>
                        )}
                        {d.statut === 'planifie' && (
                          <CButton size="sm" color="warning" variant="outline"
                            onClick={() => signalerEmpechement(d)}>
                            ⚠️ Empêchement
                          </CButton>
                        )}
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

export default MesSurveillances
