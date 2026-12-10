import React, { useEffect, useState } from 'react'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CBadge, CButton,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
  CModal, CModalBody, CModalFooter, CModalHeader,
  CFormTextarea,
} from '@coreui/react'
import { showError, showSuccess, friendlyError } from '@/components/common/ActionResult'
import ConfirmModal from '@/components/modals/ConfirmModal'
import Select from 'react-select'
import useAnneeAcademiqueDevoirs from '../hooks/useAnneeAcademiqueDevoirs'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'

const AValider: React.FC = () => {
  const [file, setFile]             = useState<Devoir[]>([])
  const [loading, setLoading]       = useState(true)
  const [selected, setSelected]     = useState<number[]>([])
  const [refusModal, setRefusModal] = useState<{ id: number } | null>(null)
  const [motif, setMotif]           = useState('')
  const [confirmLot, setConfirmLot] = useState(false)
  const [busy, setBusy]             = useState(false)
  const { anneeSelectionnee, setAnneeSelectionnee, options: anneeOptions } = useAnneeAcademiqueDevoirs()

  const charger = () => {
    setLoading(true)
    const params: Record<string, any> = {}
    if (anneeSelectionnee) params.annee_academique_id = anneeSelectionnee
    devoirsService.getFileAValider(params)
      .then((res: any) => setFile(Array.isArray(res?.data) ? res.data : (res?.data?.data ?? [])))
      .catch((err: any) => showError('Chargement impossible', friendlyError(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => { charger() }, [anneeSelectionnee])

  const accepter = async (id: number) => {
    try {
      await devoirsService.accepter(id)
      await showSuccess('Devoir validé', 'Le devoir a été validé avec succès.')
      charger()
    } catch (err) { showError('Erreur', friendlyError(err)) }
  }

  const confirmerRefus = async () => {
    if (!refusModal) return
    if (!motif.trim()) { showError('Champ obligatoire', 'Le motif de refus est obligatoire.'); return }
    setBusy(true)
    try {
      await devoirsService.refuser(refusModal.id, motif)
      await showSuccess('Devoir refusé', 'L\'enseignant a été notifié du motif de refus.')
      setRefusModal(null)
      charger()
    } catch (err) { showError('Erreur', friendlyError(err)) }
    finally { setBusy(false) }
  }

  const validerLot = async () => {
    setConfirmLot(false)
    setBusy(true)
    try {
      const res: any = await devoirsService.validerLot(selected)
      const v = res.data?.valides?.length ?? 0
      const i = res.data?.ignores?.length ?? 0
      await showSuccess('Validation en lot', `${v} devoir(s) validé(s), ${i} ignoré(s) (conflits non résolus).`)
      charger()
      setSelected([])
    } catch (err) { showError('Erreur', friendlyError(err)) }
    finally { setBusy(false) }
  }

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <strong>Devoirs à valider</strong>
              <div className="d-flex align-items-center gap-2">
                <div style={{ minWidth: 220 }}>
                  <Select
                    options={anneeOptions}
                    value={anneeOptions.find(o => o.value === anneeSelectionnee) ?? anneeOptions[0]}
                    onChange={o => setAnneeSelectionnee(o?.value ?? null)}
                    placeholder="Année académique"
                    isSearchable={false}
                    styles={{ control: (b) => ({ ...b, minHeight: 32, fontSize: 13 }) }}
                  />
                </div>
                {selected.length > 0 && (
                  <CButton color="success" size="sm" disabled={busy} onClick={() => setConfirmLot(true)}>
                    Valider la sélection ({selected.length})
                  </CButton>
                )}
              </div>
            </CCardHeader>
            <CCardBody>
              {loading ? (
                <div className="text-center p-4"><CSpinner color="primary" size="sm" /></div>
              ) : file.length === 0 ? (
                <p className="text-medium-emphasis">Aucun devoir en attente de validation.</p>
              ) : (
                <CTable small hover responsive>
                  <CTableHead>
                    <CTableRow>
                      <CTableHeaderCell>
                        <input type="checkbox"
                          onChange={e => setSelected(e.target.checked ? file.map(d => d.id) : [])}
                          checked={selected.length === file.length && file.length > 0} />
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
                          <input type="checkbox" checked={selected.includes(d.id)}
                            onChange={e => setSelected(s => e.target.checked ? [...s, d.id] : s.filter(x => x !== d.id))} />
                        </CTableDataCell>
                        <CTableDataCell><small>{d.intitule}</small></CTableDataCell>
                        <CTableDataCell><small>{d.matiere?.libelle ?? '—'}</small></CTableDataCell>
                        <CTableDataCell><small>{d.date ?? '—'} {d.heure_debut ?? ''}</small></CTableDataCell>
                        <CTableDataCell>
                          <CBadge color="light" textColor="dark" size="sm">{d.classes?.length ?? 0} classe(s)</CBadge>
                        </CTableDataCell>
                        <CTableDataCell className="d-flex gap-1">
                          <CButton color="success" size="sm" disabled={busy} onClick={() => accepter(d.id)}>Valider</CButton>
                          <CButton color="danger"  size="sm" disabled={busy} onClick={() => { setRefusModal({ id: d.id }); setMotif('') }}>Refuser</CButton>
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

      {/* Modal de saisie du motif de refus */}
      <CModal visible={refusModal !== null} onClose={() => setRefusModal(null)}>
        <CModalHeader>Motif de refus</CModalHeader>
        <CModalBody>
          <CFormTextarea rows={3} placeholder="Expliquez le motif de refus (obligatoire)..."
            value={motif} onChange={e => setMotif(e.target.value)} />
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" onClick={() => setRefusModal(null)}>Annuler</CButton>
          <CButton color="danger" disabled={busy} onClick={confirmerRefus}>
            {busy ? <CSpinner size="sm" /> : 'Confirmer le refus'}
          </CButton>
        </CModalFooter>
      </CModal>

      {/* ConfirmModal CoreUI pour validation en lot */}
      <ConfirmModal
        visible={confirmLot}
        onClose={() => setConfirmLot(false)}
        onConfirm={validerLot}
        type="warning"
        title="Validation en lot"
        message={`Valider ${selected.length} devoir(s) ? Les devoirs en conflit seront automatiquement ignorés.`}
        confirmText="Oui, valider"
        loading={busy}
      />
    </>
  )
}

export default AValider
