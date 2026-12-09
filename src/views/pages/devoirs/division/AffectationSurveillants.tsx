import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CButton, CAlert, CBadge,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
  CFormSelect,
} from '@coreui/react'
import devoirsService from '@/services/devoirs.service'
import type { SurveillantDisponible } from '@/types/devoirs.types'

const AffectationSurveillants: React.FC = () => {
  const { id }    = useParams<{ id: string }>()
  const devoirId  = Number(id)
  const [disponibles, setDisponibles] = useState<SurveillantDisponible[]>([])
  const [loading, setLoading]         = useState(true)
  const [selection, setSelection]     = useState<Record<number, string>>({})
  const [msg, setMsg]                 = useState<{ color: string; text: string } | null>(null)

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
      setMsg({ color: 'success', text: 'Surveillants affectés avec succès.' })
    } catch {
      setMsg({ color: 'danger', text: "Erreur lors de l'affectation." })
    }
  }

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader><strong>Affectation des surveillants</strong></CCardHeader>
            <CCardBody>
              {msg && <CAlert color={msg.color} dismissible onClose={() => setMsg(null)}>{msg.text}</CAlert>}
              {loading ? (
                <div className="text-center p-4"><CSpinner color="primary" size="sm" /></div>
              ) : (
                <>
                  <p className="text-medium-emphasis mb-3">
                    Agents disponibles, triés par charge de surveillance (moins chargé en premier).
                  </p>
                  <CTable small hover responsive>
                    <CTableHead>
                      <CTableRow>
                        <CTableHeaderCell>Nom</CTableHeaderCell>
                        <CTableHeaderCell>Surveillances / sem.</CTableHeaderCell>
                        <CTableHeaderCell>Rôle à affecter</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {disponibles.map(s => (
                        <CTableRow key={s.agent_id}>
                          <CTableDataCell><small>{s.nom}</small></CTableDataCell>
                          <CTableDataCell>
                            <CBadge color={s.nb_semaine >= 3 ? 'danger' : 'success'} size="sm">
                              {s.nb_semaine}
                            </CBadge>
                          </CTableDataCell>
                          <CTableDataCell>
                            <CFormSelect
                              size="sm"
                              value={selection[s.agent_id] ?? ''}
                              onChange={e => setSelection(prev =>
                                e.target.value
                                  ? { ...prev, [s.agent_id]: e.target.value }
                                  : Object.fromEntries(Object.entries(prev).filter(([k]) => Number(k) !== s.agent_id))
                              )}
                            >
                              <option value="">— Non sélectionné —</option>
                              <option value="principal">Principal</option>
                              <option value="appui">Appui</option>
                            </CFormSelect>
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                  <CButton
                    color="primary"
                    className="mt-3"
                    onClick={affecter}
                    disabled={!Object.keys(selection).length}
                  >
                    Confirmer l'affectation
                  </CButton>
                </>
              )}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </>
  )
}

export default AffectationSurveillants
