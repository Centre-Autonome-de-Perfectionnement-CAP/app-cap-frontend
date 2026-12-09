import React, { useEffect, useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import {
  CCard, CCardBody, CCardHeader, CSpinner, CButton, CAlert,
  CBadge, CRow, CCol, CFormTextarea, CFormSelect, CFormInput,
} from '@coreui/react'
import devoirsService from '@/services/devoirs.service'
import type { Devoir, PointageEmargement } from '@/types/devoirs.types'

type Phase = 'ouvrir' | 'emarger' | 'incidents' | 'cloturer' | 'pv'

// File d'attente offline (IndexedDB simplifié via localStorage pour le MVP)
const OFFLINE_KEY = 'devoirs_offline_queue'
const getQueue  = (): any[] => JSON.parse(localStorage.getItem(OFFLINE_KEY) ?? '[]')
const saveQueue = (q: any[]) => localStorage.setItem(OFFLINE_KEY, JSON.stringify(q))
const addToQueue = (item: any) => saveQueue([...getQueue(), item])

const JourJ: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const devoirId = Number(id)

  const [devoir, setDevoir]     = useState<Devoir | null>(null)
  const [apprenants, setApprenants] = useState<any[]>([])
  const [pointages, setPointages] = useState<Record<number, 'present' | 'absent' | 'retard'>>({})
  const [phase, setPhase]       = useState<Phase>('ouvrir')
  const [loading, setLoading]   = useState(true)
  const [msg, setMsg]           = useState<{ type: 'success' | 'danger' | 'info'; text: string } | null>(null)
  const [online, setOnline]     = useState(navigator.onLine)

  // Incident
  const [incType, setIncType]   = useState('telephone')
  const [incDesc, setIncDesc]   = useState('')
  const [incHeure, setIncHeure] = useState('')

  // Clôture
  const [copies, setCopies]     = useState(0)
  const [obsv, setObsv]         = useState('')

  // Sync indicator
  useEffect(() => {
    const up   = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [])

  // Sync offline au retour réseau (PWA-05)
  useEffect(() => {
    if (!online) return
    const queue = getQueue()
    if (!queue.length) return
    devoirsService.syncOffline(queue)
      .then(() => { saveQueue([]); setMsg({ type: 'success', text: `${queue.length} action(s) synchronisée(s).` }) })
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
      // Initialiser tous présents par défaut
      const init: Record<number, 'present' | 'absent' | 'retard'> = {}
      list.forEach((a: any) => { init[a.apprenant_id] = 'present' })
      setPointages(init)
      if (dRes.data?.data?.statut === 'en_cours') setPhase('emarger')
      if (dRes.data?.data?.statut === 'termine') setPhase('pv')
    }).catch(() => {})
      .finally(() => setLoading(false))
  }, [devoirId])

  const ouvrir = async () => {
    try {
      await devoirsService.ouvrir(devoirId)
      setPhase('emarger')
      setMsg({ type: 'success', text: 'Devoir ouvert — heure enregistrée.' })
    } catch {
      setMsg({ type: 'danger', text: 'Impossible d\'ouvrir le devoir.' })
    }
  }

  const setStatut = useCallback((appId: number, statut: 'present' | 'absent' | 'retard') => {
    setPointages(prev => ({ ...prev, [appId]: statut }))
  }, [])

  const sauvegarderEmargement = async () => {
    const payload = Object.entries(pointages).map(([appId, statut]) => ({
      apprenant_id: Number(appId), statut,
    }))

    if (!online) {
      addToQueue({ client_uuid: crypto.randomUUID(), type: 'emargement', devoir_id: devoirId, pointages: payload })
      setMsg({ type: 'info', text: '📶 Hors ligne — émargement en file d\'attente.' })
      setPhase('incidents')
      return
    }

    try {
      await devoirsService.emarger(devoirId, payload)
      setMsg({ type: 'success', text: 'Émargement enregistré.' })
      setPhase('incidents')
    } catch {
      setMsg({ type: 'danger', text: 'Erreur émargement.' })
    }
  }

  const ajouterIncident = async () => {
    if (!incDesc) return
    try {
      await devoirsService.signalerIncident(devoirId, { type: incType, heure_incident: incHeure || new Date().toTimeString().slice(0, 5), description: incDesc })
      setMsg({ type: 'success', text: 'Incident enregistré.' })
      setIncDesc('')
    } catch { setMsg({ type: 'danger', text: 'Erreur incident.' }) }
  }

  const cloturer = async () => {
    const payload = { copies_ramassees: copies, observations: obsv }
    if (!online) {
      addToQueue({ client_uuid: crypto.randomUUID(), type: 'cloture', devoir_id: devoirId, ...payload })
      setMsg({ type: 'info', text: '📶 Hors ligne — clôture en file d\'attente.' })
      setPhase('pv')
      return
    }
    try {
      await devoirsService.cloturer(devoirId, payload)
      setMsg({ type: 'success', text: 'Devoir clôturé.' })
      setPhase('pv')
    } catch { setMsg({ type: 'danger', text: 'Erreur clôture.' }) }
  }

  const validerPV = async () => {
    try {
      await devoirsService.validerPV(devoirId)
      setMsg({ type: 'success', text: 'PV validé et transmis.' })
    } catch { setMsg({ type: 'danger', text: 'Erreur validation PV.' }) }
  }

  if (loading) return <div className="text-center py-5"><CSpinner /></div>
  if (!devoir)  return <CAlert color="danger">Devoir introuvable.</CAlert>

  return (
    <div className="p-2 p-md-3">
      {/* Indicateur sync */}
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h5 className="mb-0">{devoir.intitule}</h5>
        <CBadge color={online ? 'success' : 'warning'}>
          {online ? '🟢 En ligne' : '🟡 Hors ligne'}
        </CBadge>
      </div>

      {msg && <CAlert color={msg.type} dismissible onClose={() => setMsg(null)} className="mb-2">{msg.text}</CAlert>}

      {/* ── Phase : Ouvrir ─────────────────────────────────────────── */}
      {phase === 'ouvrir' && (
        <CCard>
          <CCardBody className="text-center py-5">
            <p className="mb-4">Démarrer la surveillance du devoir ?</p>
            <CButton color="primary" size="lg" style={{ minWidth: 200, minHeight: 56 }} onClick={ouvrir}>
              🚀 Ouvrir le devoir
            </CButton>
          </CCardBody>
        </CCard>
      )}

      {/* ── Phase : Émargement ─────────────────────────────────────── */}
      {phase === 'emarger' && (
        <CCard>
          <CCardHeader><strong>Émargement ({apprenants.length} apprenants)</strong></CCardHeader>
          <CCardBody>
            {apprenants.map((a: any) => (
              <div key={a.apprenant_id} className="d-flex align-items-center justify-content-between py-2 border-bottom">
                <span>#{a.apprenant_id}</span>
                <div className="d-flex gap-2">
                  {(['present', 'absent', 'retard'] as const).map(s => (
                    <CButton key={s} size="sm"
                      style={{ minWidth: 80, minHeight: 40 }}
                      color={pointages[a.apprenant_id] === s ? (s === 'present' ? 'success' : s === 'absent' ? 'danger' : 'warning') : 'light'}
                      onClick={() => setStatut(a.apprenant_id, s)}>
                      {s === 'present' ? '✅' : s === 'absent' ? '❌' : '⏰'}
                    </CButton>
                  ))}
                </div>
              </div>
            ))}
            <CButton color="primary" className="mt-3 w-100" style={{ minHeight: 56 }} onClick={sauvegarderEmargement}>
              Enregistrer l'émargement →
            </CButton>
          </CCardBody>
        </CCard>
      )}

      {/* ── Phase : Incidents ──────────────────────────────────────── */}
      {phase === 'incidents' && (
        <CCard>
          <CCardHeader><strong>Incidents (optionnel)</strong></CCardHeader>
          <CCardBody>
            <CRow className="g-2 mb-3">
              <CCol xs={12} md={4}>
                <CFormSelect value={incType} onChange={e => setIncType(e.target.value)}>
                  <option value="telephone">Téléphone</option>
                  <option value="fraude_presumee">Fraude présumée</option>
                  <option value="sortie">Sortie</option>
                  <option value="malaise">Malaise</option>
                  <option value="panne">Panne</option>
                  <option value="interruption">Interruption</option>
                </CFormSelect>
              </CCol>
              <CCol xs={12} md={3}>
                <CFormInput type="time" value={incHeure} onChange={e => setIncHeure(e.target.value)} placeholder="Heure" />
              </CCol>
              <CCol xs={12} md={5}>
                <CFormTextarea rows={1} value={incDesc} onChange={e => setIncDesc(e.target.value)} placeholder="Description…" />
              </CCol>
            </CRow>
            <CButton color="warning" className="mb-3" onClick={ajouterIncident} disabled={!incDesc}>
              ➕ Ajouter l'incident
            </CButton>
            <div className="d-grid">
              <CButton color="primary" style={{ minHeight: 56 }} onClick={() => setPhase('cloturer')}>
                Passer à la clôture →
              </CButton>
            </div>
          </CCardBody>
        </CCard>
      )}

      {/* ── Phase : Clôture ────────────────────────────────────────── */}
      {phase === 'cloturer' && (
        <CCard>
          <CCardHeader><strong>Clôture du devoir</strong></CCardHeader>
          <CCardBody>
            <div className="mb-3">
              <label className="form-label">Nombre de copies ramassées *</label>
              <CFormInput type="number" min={0} value={copies} onChange={e => setCopies(Number(e.target.value))} style={{ maxWidth: 150 }} />
            </div>
            <div className="mb-3">
              <label className="form-label">Observations générales</label>
              <CFormTextarea rows={3} value={obsv} onChange={e => setObsv(e.target.value)} placeholder="RAS, incidents, notes…" />
            </div>
            <CButton color="success" className="w-100" style={{ minHeight: 56 }} onClick={cloturer}>
              🔒 Clôturer le devoir
            </CButton>
          </CCardBody>
        </CCard>
      )}

      {/* ── Phase : PV ─────────────────────────────────────────────── */}
      {phase === 'pv' && (
        <CCard>
          <CCardHeader><strong>Procès-verbal</strong></CCardHeader>
          <CCardBody className="text-center">
            <p>Le PV a été généré automatiquement.</p>
            <div className="d-flex gap-3 justify-content-center flex-wrap">
              <CButton color="primary" style={{ minHeight: 56 }} onClick={validerPV}>
                ✍️ Valider le PV
              </CButton>
              <CButton color="light" as="a" href={`/api/${devoirsService.getPVPdf(devoirId)}`} target="_blank">
                📄 Télécharger PDF
              </CButton>
            </div>
          </CCardBody>
        </CCard>
      )}
    </div>
  )
}

export default JourJ
