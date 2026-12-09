import React, { useEffect, useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CButton, CAlert, CBadge,
  CFormTextarea, CFormSelect, CFormInput,
  CTable, CTableBody, CTableDataCell,
  CTableHead, CTableHeaderCell, CTableRow,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilLockLocked, cilCheckCircle } from '@coreui/icons'
import devoirsService from '@/services/devoirs.service'
import type { Devoir } from '@/types/devoirs.types'

type Phase = 'ouvrir' | 'emarger' | 'incidents' | 'cloturer' | 'pv'

const OFFLINE_KEY = 'devoirs_offline_queue'
const getQueue    = (): any[] => JSON.parse(localStorage.getItem(OFFLINE_KEY) ?? '[]')
const saveQueue   = (q: any[]) => localStorage.setItem(OFFLINE_KEY, JSON.stringify(q))
const addToQueue  = (item: any) => saveQueue([...getQueue(), item])

const JourJ: React.FC = () => {
  const { id }   = useParams<{ id: string }>()
  const devoirId = Number(id)

  const [devoir, setDevoir]       = useState<Devoir | null>(null)
  const [apprenants, setApprenants] = useState<any[]>([])
  const [pointages, setPointages] = useState<Record<number, 'present' | 'absent' | 'retard'>>({})
  const [phase, setPhase]         = useState<Phase>('ouvrir')
  const [loading, setLoading]     = useState(true)
  const [msg, setMsg]             = useState<{ color: string; text: string } | null>(null)
  const [online, setOnline]       = useState(navigator.onLine)

  const [incType, setIncType]  = useState('telephone')
  const [incDesc, setIncDesc]  = useState('')
  const [incHeure, setIncHeure] = useState('')
  const [copies, setCopies]    = useState(0)
  const [obsv, setObsv]        = useState('')

  useEffect(() => {
    const up   = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])

  useEffect(() => {
    if (!online) return
    const queue = getQueue()
    if (!queue.length) return
    devoirsService.syncOffline(queue)
      .then(() => { saveQueue([]); setMsg({ color: 'success', text: `${queue.length} action(s) synchronisée(s).` }) })
      .catch(() => {})
  }, [online])

  useEffect(() => {
    Promise.all([
      devoirsService.getDevoir(devoirId),
      devoirsService.getApprenants(devoirId),
    ]).then(([dRes, aRes]: any[]) => {
      setDevoir(dRes.data?.data ?? null)
      const list = aRes.data?.data ?? []
      setApprenants(list)
      const init: Record<number, 'present' | 'absent' | 'retard'> = {}
      list.forEach((a: any) => { init[a.apprenant_id] = 'present' })
      setPointages(init)
      if (dRes.data?.data?.statut === 'en_cours') setPhase('emarger')
      if (dRes.data?.data?.statut === 'termine')  setPhase('pv')
    }).catch(() => {})
      .finally(() => setLoading(false))
  }, [devoirId])

  const ouvrir = async () => {
    try {
      await devoirsService.ouvrir(devoirId)
      setPhase('emarger')
      setMsg({ color: 'success', text: 'Devoir ouvert — heure enregistrée.' })
    } catch { setMsg({ color: 'danger', text: "Impossible d'ouvrir le devoir." }) }
  }

  const setStatut = useCallback((appId: number, statut: 'present' | 'absent' | 'retard') => {
    setPointages(prev => ({ ...prev, [appId]: statut }))
  }, [])

  const sauvegarderEmargement = async () => {
    const payload = Object.entries(pointages).map(([appId, statut]) => ({ apprenant_id: Number(appId), statut }))
    if (!online) {
      addToQueue({ client_uuid: crypto.randomUUID(), type: 'emargement', devoir_id: devoirId, pointages: payload })
      setMsg({ color: 'warning', text: 'Hors ligne — émargement en file d\'attente.' })
      setPhase('incidents')
      return
    }
    try {
      await devoirsService.emarger(devoirId, payload)
      setMsg({ color: 'success', text: 'Émargement enregistré.' })
      setPhase('incidents')
    } catch { setMsg({ color: 'danger', text: 'Erreur émargement.' }) }
  }

  const ajouterIncident = async () => {
    if (!incDesc) return
    try {
      await devoirsService.signalerIncident(devoirId, { type: incType, heure_incident: incHeure || new Date().toTimeString().slice(0, 5), description: incDesc })
      setMsg({ color: 'success', text: 'Incident enregistré.' })
      setIncDesc('')
    } catch { setMsg({ color: 'danger', text: 'Erreur incident.' }) }
  }

  const cloturer = async () => {
    const payload = { copies_ramassees: copies, observations: obsv }
    if (!online) {
      addToQueue({ client_uuid: crypto.randomUUID(), type: 'cloture', devoir_id: devoirId, ...payload })
      setMsg({ color: 'warning', text: 'Hors ligne — clôture en file d\'attente.' })
      setPhase('pv')
      return
    }
    try {
      await devoirsService.cloturer(devoirId, payload)
      setMsg({ color: 'success', text: 'Devoir clôturé.' })
      setPhase('pv')
    } catch { setMsg({ color: 'danger', text: 'Erreur clôture.' }) }
  }

  const validerPV = async () => {
    try {
      await devoirsService.validerPV(devoirId)
      setMsg({ color: 'success', text: 'PV validé et transmis.' })
    } catch { setMsg({ color: 'danger', text: 'Erreur validation PV.' }) }
  }

  if (loading) return <div className="text-center p-4"><CSpinner color="primary" /></div>
  if (!devoir) return <CAlert color="danger">Devoir introuvable.</CAlert>

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center">
              <strong>{devoir.intitule}</strong>
              <CBadge color={online ? 'success' : 'warning'}>
                {online ? 'En ligne' : 'Hors ligne'}
              </CBadge>
            </CCardHeader>
            <CCardBody>
              {msg && <CAlert color={msg.color} dismissible onClose={() => setMsg(null)}>{msg.text}</CAlert>}

              {phase === 'ouvrir' && (
                <div className="text-center py-4">
                  <p className="text-medium-emphasis mb-4">Démarrer la surveillance du devoir ?</p>
                  <CButton color="primary" size="lg" onClick={ouvrir}>Ouvrir le devoir</CButton>
                </div>
              )}

              {phase === 'emarger' && (
                <>
                  <p className="fw-semibold mb-3">Émargement — {apprenants.length} apprenants</p>
                  <CTable small bordered>
                    <CTableHead>
                      <CTableRow>
                        <CTableHeaderCell>Apprenant</CTableHeaderCell>
                        <CTableHeaderCell>Présent</CTableHeaderCell>
                        <CTableHeaderCell>Absent</CTableHeaderCell>
                        <CTableHeaderCell>Retard</CTableHeaderCell>
                      </CTableRow>
                    </CTableHead>
                    <CTableBody>
                      {apprenants.map((a: any) => (
                        <CTableRow key={a.apprenant_id}>
                          <CTableDataCell><small>#{a.apprenant_id}</small></CTableDataCell>
                          {(['present', 'absent', 'retard'] as const).map(s => (
                            <CTableDataCell key={s} className="text-center">
                              <input
                                type="radio"
                                name={`em-${a.apprenant_id}`}
                                checked={pointages[a.apprenant_id] === s}
                                onChange={() => setStatut(a.apprenant_id, s)}
                              />
                            </CTableDataCell>
                          ))}
                        </CTableRow>
                      ))}
                    </CTableBody>
                  </CTable>
                  <CButton color="primary" className="mt-3" onClick={sauvegarderEmargement}>
                    Enregistrer l'émargement
                  </CButton>
                </>
              )}

              {phase === 'incidents' && (
                <>
                  <p className="fw-semibold mb-3">Incidents (optionnel)</p>
                  <CRow className="g-2 mb-3">
                    <CCol xs={12} md={3}>
                      <CFormSelect value={incType} onChange={e => setIncType(e.target.value)}>
                        <option value="telephone">Téléphone</option>
                        <option value="fraude_presumee">Fraude présumée</option>
                        <option value="sortie">Sortie</option>
                        <option value="malaise">Malaise</option>
                        <option value="panne">Panne</option>
                        <option value="interruption">Interruption</option>
                      </CFormSelect>
                    </CCol>
                    <CCol xs={12} md={2}>
                      <CFormInput type="time" value={incHeure} onChange={e => setIncHeure(e.target.value)} placeholder="Heure" />
                    </CCol>
                    <CCol xs={12} md={5}>
                      <CFormTextarea rows={1} value={incDesc} onChange={e => setIncDesc(e.target.value)} placeholder="Description..." />
                    </CCol>
                    <CCol xs={12} md={2}>
                      <CButton color="warning" onClick={ajouterIncident} disabled={!incDesc}>Ajouter</CButton>
                    </CCol>
                  </CRow>
                  <CButton color="primary" onClick={() => setPhase('cloturer')}>Passer à la clôture</CButton>
                </>
              )}

              {phase === 'cloturer' && (
                <>
                  <p className="fw-semibold mb-3">Clôture du devoir</p>
                  <CRow className="g-3 mb-3">
                    <CCol xs={12} md={4}>
                      <label className="form-label">Copies ramassées *</label>
                      <CFormInput type="number" min={0} value={copies} onChange={e => setCopies(Number(e.target.value))} />
                    </CCol>
                    <CCol xs={12} md={8}>
                      <label className="form-label">Observations générales</label>
                      <CFormTextarea rows={2} value={obsv} onChange={e => setObsv(e.target.value)} />
                    </CCol>
                  </CRow>
                  <CButton color="success" onClick={cloturer}>
                    <CIcon icon={cilLockLocked} className="me-1" />Clôturer le devoir
                  </CButton>
                </>
              )}

              {phase === 'pv' && (
                <div className="text-center py-4">
                  <p className="fw-semibold mb-3">Le procès-verbal a été généré automatiquement.</p>
                  <div className="d-flex gap-3 justify-content-center flex-wrap">
                    <CButton color="primary" onClick={validerPV}>
                      <CIcon icon={cilCheckCircle} className="me-1" />Valider le PV
                    </CButton>
                    <CButton color="secondary" variant="outline"
                      href={`/api/${devoirsService.getPVPdf(devoirId)}`} target="_blank">
                      Télécharger PDF
                    </CButton>
                  </div>
                </div>
              )}
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </>
  )
}

export default JourJ
