import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  CCard, CCardBody, CCardHeader, CSpinner, CButton, CAlert, CBadge,
} from '@coreui/react'
import devoirsService from '@/services/devoirs.service'
import type { SurveillantDisponible } from '@/types/devoirs.types'

const AffectationSurveillants: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const devoirId = Number(id)
  const [disponibles, setDisponibles] = useState<SurveillantDisponible[]>([])
  const [loading, setLoading]   = useState(true)
  const [selection, setSelection] = useState<{ [agentId: number]: string }>({})
  const [msg, setMsg] = useState<{ type: 'success' | 'danger'; text: string } | null>(null)

  useEffect(() => {
    devoirsService.getSurveillantsDisponibles(devoirId)
      .then((res: any) => setDisponibles(res.data?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [devoirId])

  const affecter = async () => {
    const payload = Object.entries(selection).map(([agentId, role]) => ({
      agent_id: Number(agentId), agent_type: 'professor', role,
    }))
    if (!payload.length) return
    try {
      await devoirsService.affecter(devoirId, payload)
      setMsg({ type: 'success', text: 'Surveillants affectés.' })
    } catch {
      setMsg({ type: 'danger', text: 'Erreur lors de l\'affectation.' })
    }
  }

  return (
    <div className="p-3">
      <h4 className="mb-3">Affectation des surveillants</h4>
      {msg && <CAlert color={msg.type} dismissible onClose={() => setMsg(null)}>{msg.text}</CAlert>}
      <CCard>
        <CCardHeader>Agents disponibles (triés par charge)</CCardHeader>
        <CCardBody>
          {loading ? <div className="text-center py-4"><CSpinner /></div> : (
            <>
              <div className="table-responsive">
                <table className="table table-hover mb-3">
                  <thead><tr><th>Nom</th><th>Surveillances/sem.</th><th>Rôle à affecter</th></tr></thead>
                  <tbody>
                    {disponibles.map(s => (
                      <tr key={s.agent_id}>
                        <td>{s.nom}</td>
                        <td><CBadge color={s.nb_semaine >= 3 ? 'danger' : 'success'}>{s.nb_semaine}</CBadge></td>
                        <td>
                          <select className="form-select form-select-sm"
                            value={selection[s.agent_id] ?? ''}
                            onChange={e => setSelection(prev => e.target.value
                              ? { ...prev, [s.agent_id]: e.target.value }
                              : Object.fromEntries(Object.entries(prev).filter(([k]) => Number(k) !== s.agent_id)))
                            }>
                            <option value="">— Non sélectionné —</option>
                            <option value="principal">Principal</option>
                            <option value="appui">Appui</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <CButton color="primary" onClick={affecter} disabled={!Object.keys(selection).length}>
                Confirmer l'affectation
              </CButton>
            </>
          )}
        </CCardBody>
      </CCard>
    </div>
  )
}

export default AffectationSurveillants
