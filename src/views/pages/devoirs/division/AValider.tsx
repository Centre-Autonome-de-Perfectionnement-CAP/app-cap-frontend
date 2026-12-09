import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CSpinner, CBadge, CButton,
  CModal, CModalBody, CModalFooter, CModalHeader, CFormTextarea, CAlert,
} from '@coreui/react'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'

const AValider: React.FC = () => {
  const [file, setFile]       = useState<Devoir[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<number[]>([])
  const [modal, setModal]     = useState<{ id: number; action: 'refuser' | 'contre' } | null>(null)
  const [motif, setMotif]     = useState('')
  const [msg, setMsg]         = useState<{ type: 'success' | 'danger'; text: string } | null>(null)

  const charger = () => {
    setLoading(true)
    devoirsService.getFileAValider()
      .then((res: any) => setFile(res.data?.data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { charger() }, [])

  const accepter = async (id: number) => {
    try { await devoirsService.accepter(id); setMsg({ type: 'success', text: 'Devoir validé.' }); charger() }
    catch { setMsg({ type: 'danger', text: 'Erreur lors de la validation.' }) }
  }

  const confirmerRefus = async () => {
    if (!modal) return
    try {
      await devoirsService.refuser(modal.id, motif)
      setMsg({ type: 'success', text: 'Devoir refusé.' }); setModal(null); charger()
    } catch { setMsg({ type: 'danger', text: 'Motif obligatoire.' }) }
  }

  const validerLot = async () => {
    const res: any = await devoirsService.validerLot(selected)
    setMsg({ type: 'success', text: `${res.data?.valides?.length ?? 0} validé(s), ${res.data?.ignores?.length ?? 0} ignoré(s).` })
    charger(); setSelected([])
  }

  return (
    <div className="p-3">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0">À valider</h4>
        {selected.length > 0 && (
          <CButton color="success" size="sm" onClick={validerLot}>
            ✅ Valider {selected.length} sélectionné(s)
          </CButton>
        )}
      </div>

      {msg && <CAlert color={msg.type} dismissible onClose={() => setMsg(null)}>{msg.text}</CAlert>}

      <CCard>
        <CCardBody>
          {loading ? (
            <div className="text-center py-4"><CSpinner /></div>
          ) : file.length === 0 ? (
            <p className="text-muted mb-0">Aucun devoir en attente de validation.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead>
                  <tr>
                    <th><input type="checkbox" onChange={e => setSelected(e.target.checked ? file.map(d => d.id) : [])} /></th>
                    <th>Intitulé</th><th>Matière</th><th>Date</th><th>Classes</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {file.map(d => (
                    <tr key={d.id}>
                      <td><input type="checkbox" checked={selected.includes(d.id)} onChange={e => setSelected(s => e.target.checked ? [...s, d.id] : s.filter(x => x !== d.id))} /></td>
                      <td>{d.intitule}</td>
                      <td>{d.matiere?.libelle ?? '—'}</td>
                      <td>{d.date ?? '—'} {d.heure_debut ?? ''}</td>
                      <td><CBadge color="light" textColor="dark">{d.classes?.length ?? 0} classe(s)</CBadge></td>
                      <td className="d-flex gap-1">
                        <CButton size="sm" color="success" onClick={() => accepter(d.id)}>✅</CButton>
                        <CButton size="sm" color="danger" onClick={() => { setModal({ id: d.id, action: 'refuser' }); setMotif('') }}>❌</CButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CCardBody>
      </CCard>

      {/* Modal refus */}
      <CModal visible={modal !== null} onClose={() => setModal(null)}>
        <CModalHeader>Motif de refus</CModalHeader>
        <CModalBody>
          <CFormTextarea rows={3} placeholder="Expliquez le motif de refus..." value={motif} onChange={e => setMotif(e.target.value)} />
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setModal(null)}>Annuler</CButton>
          <CButton color="danger" onClick={confirmerRefus}>Refuser</CButton>
        </CModalFooter>
      </CModal>
    </div>
  )
}

export default AValider
