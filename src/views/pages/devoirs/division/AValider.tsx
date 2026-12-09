import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CBadge, CButton,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
  CModal, CModalBody, CModalFooter, CModalHeader,
  CFormTextarea, CAlert,
} from '@coreui/react'
import { useNavigate } from 'react-router-dom'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'

const AValider: React.FC = () => {
  const [file, setFile]       = useState<Devoir[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<number[]>([])
  const [modal, setModal]     = useState<{ id: number } | null>(null)
  const [motif, setMotif]     = useState('')
  const [msg, setMsg]         = useState<{ color: string; text: string } | null>(null)

  const charger = () => {
    setLoading(true)
    devoirsService.getFileAValider()
      .then((res: any) => setFile(res.data?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { charger() }, [])

  const accepter = async (id: number) => {
    try {
      await devoirsService.accepter(id)
      setMsg({ color: 'success', text: 'Devoir validé avec succès.' })
      charger()
    } catch {
      setMsg({ color: 'danger', text: 'Erreur lors de la validation.' })
    }
  }

  const confirmerRefus = async () => {
    if (!modal) return
    try {
      await devoirsService.refuser(modal.id, motif)
      setMsg({ color: 'success', text: 'Devoir refusé.' })
      setModal(null)
      charger()
    } catch {
      setMsg({ color: 'danger', text: 'Le motif est obligatoire.' })
    }
  }

  const validerLot = async () => {
    try {
      const res: any = await devoirsService.validerLot(selected)
      setMsg({
        color: 'success',
        text: `${res.data?.valides?.length ?? 0} validé(s), ${res.data?.ignores?.length ?? 0} ignoré(s).`,
      })
      charger()
      setSelected([])
    } catch {
      setMsg({ color: 'danger', text: 'Erreur lors de la validation en lot.' })
    }
  }

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center">
              <strong>Devoirs à valider</strong>
              {selected.length > 0 && (
                <CButton color="success" size="sm" onClick={validerLot}>
                  Valider la sélection ({selected.length})
                </CButton>
              )}
            </CCardHeader>
            <CCardBody>
              {msg && (
                <CAlert color={msg.color} dismissible onClose={() => setMsg(null)}>
                  {msg.text}
                </CAlert>
              )}

              {loading ? (
                <div className="text-center p-4"><CSpinner color="primary" size="sm" /></div>
              ) : file.length === 0 ? (
                <p className="text-medium-emphasis">Aucun devoir en attente de validation.</p>
              ) : (
                <CTable small hover responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>
                        <input
                          type="checkbox"
                          onChange={e => setSelected(e.target.checked ? file.map(d => d.id) : [])}
                          checked={selected.length === file.length && file.length > 0}
                        />
                      </CTableHeaderCell>
                      <CTableHeaderCell>Intitulé</CTableHeaderCell>
                      <CTableHeaderCell>Matière</CTableHeaderCell>
                      <CTableHeaderCell>Date</CTableHeaderCell>
                      <CTableHeaderCell>Classes</CTableHeaderCell>
                      <CTableHeaderCell>Actions</CTableHeaderCell>
                    </CTableRow>
                  </CTableHead>
                  <CTableBody>
                    {file.map(d => (
                      <CTableRow key={d.id}>
                        <CTableDataCell>
                          <input
                            type="checkbox"
                            checked={selected.includes(d.id)}
                            onChange={e => setSelected(s =>
                              e.target.checked ? [...s, d.id] : s.filter(x => x !== d.id)
                            )}
                          />
                        </CTableDataCell>
                        <CTableDataCell><small>{d.intitule}</small></CTableDataCell>
                        <CTableDataCell><small>{d.matiere?.libelle ?? '—'}</small></CTableDataCell>
                        <CTableDataCell><small>{d.date ?? '—'} {d.heure_debut ?? ''}</small></CTableDataCell>
                        <CTableDataCell>
                          <CBadge color="light" textColor="dark" size="sm">
                            {d.classes?.length ?? 0} classe(s)
                          </CBadge>
                        </CTableDataCell>
                        <CTableDataCell className="d-flex gap-1">
                          <CButton color="success" size="sm" onClick={() => accepter(d.id)}>
                            Valider
                          </CButton>
                          <CButton
                            color="danger"
                            size="sm"
                            onClick={() => { setModal({ id: d.id }); setMotif('') }}
                          >
                            Refuser
                          </CButton>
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

      <CModal visible={modal !== null} onClose={() => setModal(null)}>
        <CModalHeader>Motif de refus</CModalHeader>
        <CModalBody>
          <CFormTextarea
            rows={3}
            placeholder="Expliquez le motif de refus (obligatoire)..."
            value={motif}
            onChange={e => setMotif(e.target.value)}
          />
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModal(null)}>Annuler</CButton>
          <CButton color="danger" onClick={confirmerRefus}>Confirmer le refus</CButton>
        </CModalFooter>
      </CModal>
    </>
  )
}

export default AValider
