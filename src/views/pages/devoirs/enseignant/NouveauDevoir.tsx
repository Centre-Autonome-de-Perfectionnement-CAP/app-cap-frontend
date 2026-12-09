import React, { useEffect, useRef, useState } from 'react'
import {
  CButton, CCard, CCardBody, CCardHeader, CCol, CForm,
  CFormInput, CFormLabel, CFormSelect, CRow, CSpinner,
  CAlert, CProgress, CBadge,
} from '@coreui/react'
import { useNavigate, useParams } from 'react-router-dom'
import devoirsService from '@/services/devoirs.service'
import type { BlocIdentification, BlocCalendrier, BlocRattachement, CreneauPropose, ResultatControle } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'

const ETAPES = ['Identification', 'Rattachement', 'Calendrier', 'Consignes']

const NouveauDevoir: React.FC = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const [etape, setEtape]       = useState(0)
  const [devoirId, setDevoirId] = useState<number | null>(id ? Number(id) : null)
  const [saving, setSaving]     = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [controles, setControles]   = useState<ResultatControle | null>(null)
  const [classes, setClasses]       = useState<any[]>([])
  const [matieres, setMatieres]     = useState<any[]>([])

  // Champs du formulaire
  const [intitule, setIntitule]       = useState('')
  const [type, setType]               = useState<'surveille' | 'non_surveille'>('surveille')
  const [nature, setNature]           = useState('devoir')
  const [ponderation, setPonderation] = useState<number | ''>('')
  const [matiereId, setMatiereId]     = useState<number | ''>('')
  const [selectedClasses, setSelectedClasses] = useState<number[]>([])
  const [date, setDate]               = useState('')
  const [heureDebut, setHeureDebut]   = useState('')
  const [duree, setDuree]             = useState<number | ''>(120)
  const [dateOuverture, setDateOuverture] = useState('')
  const [dateLimite, setDateLimite]   = useState('')

  useEffect(() => {
    devoirsService.getMesClasses()
      .then((res: any) => {
        setClasses(res.data?.classes ?? [])
        setMatieres(res.data?.matieres ?? [])
      }).catch(() => {})
  }, [])

  // Auto-save un bloc
  const autoSave = async (bloc: string, data: Record<string, any>) => {
    if (!devoirId) return
    setSaving(true)
    try { await devoirsService.saveBloc(devoirId, bloc, data) }
    catch {}
    finally { setSaving(false) }
  }

  const creerBrouillon = async () => {
    if (devoirId) return
    setSaving(true)
    try {
      const res: any = await devoirsService.createDevoir({
        intitule: intitule || 'Nouveau devoir',
        type,
        classes: selectedClasses,
      })
      setDevoirId(res.data?.data?.id ?? null)
    } catch {}
    finally { setSaving(false) }
  }

  const handleNext = async () => {
    if (!devoirId) await creerBrouillon()
    if (etape === 0) await autoSave('identification', { intitule, type, nature, ponderation: ponderation || undefined })
    if (etape === 1) await autoSave('rattachement', { matiere_id: matiereId || undefined, classes: selectedClasses })
    if (etape === 2) {
      await autoSave('calendrier', { date: date || undefined, heure_debut: heureDebut || undefined, duree_minutes: duree || undefined, date_ouverture: dateOuverture || undefined, date_limite: dateLimite || undefined })
      // Vérification des contrôles
      if (devoirId) {
        const r: any = await devoirsService.controler(devoirId)
        setControles(r.data)
      }
    }
    setEtape(e => Math.min(e + 1, ETAPES.length - 1))
  }

  const handleSoumettre = async () => {
    if (!devoirId) return
    setSubmitting(true)
    try {
      const res: any = await devoirsService.soumettre(devoirId)
      if (res.data?.controles?.valide === false) {
        setControles(res.data.controles)
      } else {
        navigate(FRONTEND_ROUTES.DEVOIRS.DETAIL(devoirId))
      }
    } catch (e: any) {
      if (e?.response?.data?.controles) setControles(e.response.data.controles)
    } finally { setSubmitting(false) }
  }

  const appliquerCreneau = (c: CreneauPropose) => {
    setDate(c.date)
    setHeureDebut(c.heure_debut)
    setDuree(c.duree)
    setEtape(2)
  }

  return (
    <div className="p-3">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0">{id ? 'Modifier le devoir' : 'Nouveau devoir'}</h4>
        {saving && <span className="text-muted small"><CSpinner size="sm" /> Enregistrement…</span>}
      </div>

      {/* Barre de progression */}
      <CProgress value={(etape / (ETAPES.length - 1)) * 100} className="mb-3" />
      <div className="d-flex gap-2 mb-4">
        {ETAPES.map((e, i) => (
          <CBadge key={i} color={i === etape ? 'primary' : i < etape ? 'success' : 'secondary'}>
            {i + 1}. {e}
          </CBadge>
        ))}
      </div>

      {/* Blocages */}
      {controles && !controles.valide && (
        <div className="mb-3">
          {controles.blocages.map((b, i) => (
            <CAlert key={i} color="danger" className="mb-2">
              ⛔ {b.message}
              {b.derogation && <span className="ms-2 badge bg-warning text-dark">Dérogation possible</span>}
            </CAlert>
          ))}
          {controles.alertes.map((a, i) => (
            <CAlert key={i} color="warning" className="mb-2">⚠️ {a.message}</CAlert>
          ))}
          {controles.creneaux.length > 0 && (
            <div className="mt-2">
              <strong className="small">Créneaux disponibles :</strong>
              <div className="d-flex flex-wrap gap-2 mt-1">
                {controles.creneaux.map((c, i) => (
                  <CButton key={i} size="sm" color="success" variant="outline" onClick={() => appliquerCreneau(c)}>
                    📅 {c.date} à {c.heure_debut} {c.salle ? `— ${c.salle}` : ''}
                  </CButton>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <CCard>
        <CCardHeader><strong>Étape {etape + 1} — {ETAPES[etape]}</strong></CCardHeader>
        <CCardBody>
          <CForm>
            {etape === 0 && (
              <CRow className="g-3">
                <CCol xs={12}>
                  <CFormLabel>Intitulé *</CFormLabel>
                  <CFormInput value={intitule} onChange={e => setIntitule(e.target.value)} placeholder="Ex. Contrôle de Réseaux" />
                </CCol>
                <CCol xs={12} md={4}>
                  <CFormLabel>Type *</CFormLabel>
                  <CFormSelect value={type} onChange={e => setType(e.target.value as any)}>
                    <option value="surveille">Surveillé</option>
                    <option value="non_surveille">Non surveillé</option>
                  </CFormSelect>
                </CCol>
                <CCol xs={12} md={4}>
                  <CFormLabel>Nature</CFormLabel>
                  <CFormSelect value={nature} onChange={e => setNature(e.target.value)}>
                    <option value="devoir">Devoir</option>
                    <option value="composition">Composition</option>
                    <option value="controle_continu">Contrôle continu</option>
                    <option value="travail">Travail à rendre</option>
                  </CFormSelect>
                </CCol>
                <CCol xs={12} md={4}>
                  <CFormLabel>Pondération (%)</CFormLabel>
                  <CFormInput type="number" min={1} max={100} value={ponderation} onChange={e => setPonderation(Number(e.target.value) || '')} />
                </CCol>
              </CRow>
            )}

            {etape === 1 && (
              <CRow className="g-3">
                <CCol xs={12} md={6}>
                  <CFormLabel>Matière</CFormLabel>
                  <CFormSelect value={matiereId} onChange={e => setMatiereId(Number(e.target.value) || '')}>
                    <option value="">— Choisir —</option>
                    {matieres.map((m: any) => <option key={m.id} value={m.id}>{m.libelle}</option>)}
                  </CFormSelect>
                </CCol>
                <CCol xs={12} md={6}>
                  <CFormLabel>Classes *</CFormLabel>
                  <select multiple className="form-select" value={selectedClasses.map(String)}
                    onChange={e => setSelectedClasses(Array.from(e.target.selectedOptions, o => Number(o.value)))}>
                    {classes.map((c: any) => <option key={c.id} value={c.id}>{c.nom}</option>)}
                  </select>
                  <small className="text-muted">Ctrl+clic pour plusieurs classes</small>
                </CCol>
              </CRow>
            )}

            {etape === 2 && (
              <CRow className="g-3">
                {type === 'surveille' ? (
                  <>
                    <CCol xs={12} md={4}><CFormLabel>Date *</CFormLabel><CFormInput type="date" value={date} onChange={e => setDate(e.target.value)} /></CCol>
                    <CCol xs={12} md={4}><CFormLabel>Heure de début *</CFormLabel><CFormInput type="time" value={heureDebut} onChange={e => setHeureDebut(e.target.value)} /></CCol>
                    <CCol xs={12} md={4}><CFormLabel>Durée (min) *</CFormLabel><CFormInput type="number" value={duree} onChange={e => setDuree(Number(e.target.value) || '')} /></CCol>
                  </>
                ) : (
                  <>
                    <CCol xs={12} md={6}><CFormLabel>Date d'ouverture *</CFormLabel><CFormInput type="datetime-local" value={dateOuverture} onChange={e => setDateOuverture(e.target.value)} /></CCol>
                    <CCol xs={12} md={6}><CFormLabel>Date limite de dépôt *</CFormLabel><CFormInput type="datetime-local" value={dateLimite} onChange={e => setDateLimite(e.target.value)} /></CCol>
                  </>
                )}
              </CRow>
            )}

            {etape === 3 && (
              <p className="text-muted">Les consignes (documents autorisés, calculatrice, barème…) sont enregistrées après soumission.</p>
            )}
          </CForm>
        </CCardBody>
      </CCard>

      <div className="d-flex justify-content-between mt-3">
        <CButton color="light" disabled={etape === 0} onClick={() => setEtape(e => e - 1)}>← Précédent</CButton>
        {etape < ETAPES.length - 1 ? (
          <CButton color="primary" onClick={handleNext}>Suivant →</CButton>
        ) : (
          <CButton color="success" onClick={handleSoumettre} disabled={submitting}>
            {submitting ? <CSpinner size="sm" /> : '✅ Soumettre'}
          </CButton>
        )}
      </div>
    </div>
  )
}

export default NouveauDevoir
