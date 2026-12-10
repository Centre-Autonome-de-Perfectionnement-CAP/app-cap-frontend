import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CButton, CBadge,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
  CFormSelect,
} from '@coreui/react'
import { showError, showSuccess, friendlyError } from '@/components/common/ActionResult'
import ConfirmModal from '@/components/modals/ConfirmModal'
import devoirsService from '@/services/devoirs.service'
import type { SurveillantDisponible } from '@/types/devoirs.types'

const AffectationSurveillants: React.FC = () => {
  const { id }  = useParams<{ id: string }>()
  const devoirId = Number(id)

  const [disponibles, setDisponibles] = useState<SurveillantDisponible[]>([])
  const [loading, setLoading]         = useState(true)
  const [selection, setSelection]     = useState<Record<number, string>>({})
  const [confirmVisible, setConfirm]  = useState(false)
  const [busy, setBusy]               = useState(false)

  useEffect(() => {
    devoirsService.getSurveillantsDisponibles(devoirId)
      .then((res: any) => setDisponibles(Array.isArray(res?.data) ? res.data : (res?.data?.data ?? [])))
      .catch((err: any) => showError('Chargement impossible', friendlyError(err)))
      .finally(() => setLoading(false))
  }, [devoirId])

  const affecter = async () => {
    setConfirm(false)
    const payload = Object.entries(selection).map(([agentId, role]) => ({
      agent_id: Number(agentId), agent_type: 'professor', role,
    }))
    if (!payload.length) return
    setBusy(true)
    try {
      await devoirsService.affecter(devoirId, payload)
      await showSuccess('Surveillants affectés', 'Les convocations seront envoyées automatiquement.')
    } catch (err) { showError('Erreur', friendlyError(err)) }
    finally { setBusy(false) }
  }

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader><strong>Affectation des surveillants</strong></CCardHeader>
            <CCardBody>
              {loading ? (
                <div className="text-center p-4"><CSpinner color="primary" size="sm" /></div>
              ) : (
                <>
                  <p className="text-medium-emphasis mb-3">
                    Agents disponibles, triés par charge (moins chargé en premier).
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
                            <CFormSelect size="sm"
                              value={selection[s.agent_id] ?? ''}
                              onChange={e => setSelection(prev =>
                                e.target.value
                                  ? { ...prev, [s.agent_id]: e.target.value }
                                  : Object.fromEntries(Object.entries(prev).filter(([k]) => Number(k) !== s.agent_id))
                              )}>
                              <option value="">— Non sélectionné —</option>
                              <option value="principal">Principal</option>
                              <option value="appui">Appui</option>
                            </CFormSelect>
                          </CTableDataCell>
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                  <CButton color="primary" className="mt-3"
                    disabled={!Object.keys(selection).length || busy}
                    onClick={() => setConfirm(true)}>
                    Confirmer l'affectation
                  </CButton>
                </>
              )}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>

      <ConfirmModal
        visible={confirmVisible}
        onClose={() => setConfirm(false)}
        onConfirm={affecter}
        type="info"
        title="Affecter les surveillants ?"
        message={`Affecter ${Object.keys(selection).length} surveillant(s) à ce devoir ?`}
        confirmText="Oui, affecter"
        loading={busy}
      />
    </>
  )
}

export default AffectationSurveillants
