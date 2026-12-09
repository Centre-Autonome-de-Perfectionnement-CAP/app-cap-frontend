import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  CCard, CCardBody, CCardHeader, CCol, CRow,
  CSpinner, CButton, CAlert, CProgress,
  CForm, CFormInput, CFormLabel, CFormSelect,
  CBadge,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilArrowLeft, cilArrowRight, cilCheckCircle } from '@coreui/icons'
import { showError, showSuccess, friendlyError } from '@/components/common/ActionResult'
import coursService from '@/services/cours.service'
import devoirsService from '@/services/devoirs.service'
import { useAuth } from '@/contexts'
import type { ResultatControle, CreneauPropose } from '@/types/devoirs.types'
import { FRONTEND_ROUTES } from '@/constants'

const ETAPES = ['Identification', 'Rattachement', 'Calendrier', 'Consignes']

const NouveauDevoir: React.FC = () => {
  const { id }   = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { userId, role } = useAuth()

  const [etape, setEtape]           = useState(0)
  const devoirIdRef                 = useRef<number | null>(id ? Number(id) : null)
  const [devoirIdState, setDevoirIdState] = useState<number | null>(id ? Number(id) : null)
  const [saving, setSaving]         = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [controles, setControles]   = useState<ResultatControle | null>(null)
  const [erreur, setErreur]         = useState<string | null>(null)

  const [classes, setClasses]   = useState<any[]>([])
  const [matieres, setMatieres] = useState<any[]>([])

  const [intitule, setIntitule]   = useState('')
  const [type, setType]           = useState<'surveille' | 'non_surveille'>('surveille')
  const [nature, setNature]       = useState('devoir')
  const [ponderation, setPond]    = useState<number | ''>('')
  const [matiereId, setMatiereId] = useState<number | ''>('')
  const [selectedClasses, setSC]  = useState<number[]>([])
  const [date, setDate]           = useState('')
  const [heureDebut, setHeure]    = useState('')
  const [duree, setDuree]         = useState<number | ''>(120)
  const [dateOuverture, setDO]    = useState('')
  const [dateLimite, setDL]       = useState('')

  useEffect(() => {
    coursService.getClassGroups()
      .then((data: any) => setClasses(Array.isArray(data) ? data : []))
      .catch(() => {})

    if (role === 'professeur' && userId) {
      coursService.getCourseElementProfessorAssignments({ professor_id: userId, per_page: 200 })
        .then((res: any) => {
          const ecues = (res.data ?? []).map((a: any) => a.courseElement ?? a.course_element).filter(Boolean)
          setMatieres(ecues.filter((e: any, i: number, arr: any[]) => arr.findIndex((x: any) => x.id === e.id) === i))
        })
        .catch(() => {})
    } else {
      coursService.getCourseElements({ per_page: 300 })
        .then((res: any) => setMatieres(res.data ?? []))
        .catch(() => {})
    }
  }, [userId, role])

  const handleNext = async () => {
    // Verrou anti-double-clic
    if (saving) return

    // Validation synchrone
    if (etape === 0 && !intitule.trim()) {
      setErreur('L\'intitulé est obligatoire.')
      return
    }
    if (etape === 1 && !selectedClasses.length) {
      setErreur('Sélectionnez au moins une classe.')
      return
    }
    if (etape === 2 && type === 'surveille' && (!date || !heureDebut || !duree)) {
      setErreur('La date, l\'heure et la durée sont obligatoires.')
      return
    }
    if (etape === 2 && type === 'non_surveille' && (!dateOuverture || !dateLimite)) {
      setErreur('La date d\'ouverture et la date limite sont obligatoires.')
      return
    }
    setErreur(null)
    setSaving(true)

    try {
      // Étape 0 : créer le brouillon si pas encore fait
      let currentId = devoirIdRef.current
      if (!currentId && etape === 0) {
        const res: any = await devoirsService.createDraft({ intitule: intitule.trim(), type, nature })
        currentId = res?.data?.id ?? res?.id ?? null
        if (!currentId) { setErreur('Impossible de créer le brouillon.'); return }
        devoirIdRef.current = currentId
        setDevoirIdState(currentId)
      }

      // Auto-save silencieux (non bloquant)
      if (currentId) {
        if (etape === 0) devoirsService.saveBloc(currentId, 'identification', { intitule, type, nature, ponderation: ponderation || undefined }).catch(() => {})
        if (etape === 1) devoirsService.saveBloc(currentId, 'rattachement', { matiere_id: matiereId || undefined, classes: selectedClasses }).catch(() => {})
        if (etape === 2) {
          devoirsService.saveBloc(currentId, 'calendrier', { date, heure_debut: heureDebut, duree_minutes: duree, date_ouverture: dateOuverture, date_limite: dateLimite }).catch(() => {})
          devoirsService.controler(currentId).then((r: any) => setControles(r.data)).catch(() => {})
        }
      }

      // Passer à l'étape suivante
      setEtape(e => Math.min(e + 1, ETAPES.length - 1))

    } catch (err) {
      setErreur(friendlyError(err))
    } finally {
      setSaving(false)
    }
  }

  const handleSoumettre = async () => {
    if (!devoirIdRef.current) return
    setSubmitting(true)
    try {
      const res: any = await devoirsService.soumettre(devoirIdRef.current)
      if (res.data?.controles?.valide === false) {
        setControles(res.data.controles)
        setErreur('Des conflits ont été détectés. Choisissez un créneau alternatif.')
      } else {
        await showSuccess('Devoir soumis', 'Le devoir a été transmis au Responsable Division.')
        navigate(FRONTEND_ROUTES.DEVOIRS.DETAIL(devoirIdRef.current))
      }
    } catch (e: any) {
      if (e?.response?.data?.controles) {
        setControles(e.response.data.controles)
        setErreur(e.response.data.message ?? 'Des conflits ont été détectés.')
      } else {
        await showError('Erreur', friendlyError(e))
      }
    } finally { setSubmitting(false) }
  }

  const appliquerCreneau = (c: CreneauPropose) => {
    setDate(c.date); setHeure(c.heure_debut); setDuree(c.duree)
    setEtape(2); setControles(null); setErreur(null)
  }

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader className="d-flex justify-content-between align-items-center">
              <strong>{id ? 'Modifier le devoir' : 'Nouveau devoir'}</strong>
              {saving && <small className="text-medium-emphasis"><CSpinner size="sm" className="me-1" />Enregistrement...</small>}
            </CCardHeader>
            <CCardBody>
              <CProgress value={(etape / (ETAPES.length - 1)) * 100} className="mb-3" color="primary" />
              <div className="d-flex gap-2 mb-4">
                {ETAPES.map((e, i) => (
                  <CBadge key={i} color={i === etape ? 'primary' : i < etape ? 'success' : 'secondary'}>{i + 1}. {e}</CBadge>
                ))}
              </div>

              {erreur && <CAlert color="danger" dismissible onClose={() => setErreur(null)} className="mb-3">{erreur}</CAlert>}

              {controles && !controles.valide && (
                <div className="mb-3">
                  {controles.blocages.map((b, i) => (
                    <CAlert key={i} color="danger" className="mb-2">
                      {b.message}
                      {b.derogation && <CBadge color="warning" className="ms-2">Dérogation possible</CBadge>}
                    </CAlert>
                  ))}
                  {controles.alertes.map((a, i) => <CAlert key={i} color="warning" className="mb-2">{a.message}</CAlert>)}
                  {controles.creneaux.length > 0 && (
                    <div className="mt-2">
                      <small className="fw-semibold">Créneaux disponibles :</small>
                      <div className="d-flex flex-wrap gap-2 mt-1">
                        {controles.creneaux.map((c, i) => (
                          <CButton key={i} color="success" variant="outline" size="sm" onClick={() => appliquerCreneau(c)}>
                            {c.date} à {c.heure_debut}{c.salle ? ` — ${c.salle}` : ''}
                          </CButton>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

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
                      <CFormInput type="number" min={1} max={100} value={ponderation} onChange={e => setPond(Number(e.target.value) || '')} />
                    </CCol>
                  </CRow>
                )}

                {etape === 1 && (
                  <CRow className="g-3">
                    <CCol xs={12} md={6}>
                      <CFormLabel>Matière</CFormLabel>
                      <CFormSelect value={matiereId} onChange={e => setMatiereId(Number(e.target.value) || '')}>
                        <option value="">— Choisir une matière —</option>
                        {matieres.map((m: any) => <option key={m.id} value={m.id}>{m.name ?? m.label ?? `Matière #${m.id}`}</option>)}
                      </CFormSelect>
                    </CCol>
                    <CCol xs={12} md={6}>
                      <CFormLabel>Classes * <small className="text-medium-emphasis">(Ctrl+clic pour plusieurs)</small></CFormLabel>
                      <select multiple className="form-select" size={Math.min(8, Math.max(4, classes.length))}
                        value={selectedClasses.map(String)}
                        onChange={e => setSC(Array.from(e.target.selectedOptions, o => Number(o.value)))}>
                        {classes.map((c: any) => <option key={c.id} value={c.id}>{c.group_name ?? c.name ?? `Classe #${c.id}`}</option>)}
                      </select>
                      {selectedClasses.length > 0 && <small className="text-success">{selectedClasses.length} classe(s)</small>}
                    </CCol>
                  </CRow>
                )}

                {etape === 2 && (
                  <CRow className="g-3">
                    {type === 'surveille' ? (
                      <>
                        <CCol xs={12} md={4}><CFormLabel>Date *</CFormLabel><CFormInput type="date" value={date} onChange={e => setDate(e.target.value)} /></CCol>
                        <CCol xs={12} md={4}><CFormLabel>Heure de début *</CFormLabel><CFormInput type="time" value={heureDebut} onChange={e => setHeure(e.target.value)} /></CCol>
                        <CCol xs={12} md={4}><CFormLabel>Durée (min) *</CFormLabel><CFormInput type="number" min={15} max={480} value={duree} onChange={e => setDuree(Number(e.target.value) || '')} /></CCol>
                      </>
                    ) : (
                      <>
                        <CCol xs={12} md={6}><CFormLabel>Date d'ouverture *</CFormLabel><CFormInput type="datetime-local" value={dateOuverture} onChange={e => setDO(e.target.value)} /></CCol>
                        <CCol xs={12} md={6}><CFormLabel>Date limite *</CFormLabel><CFormInput type="datetime-local" value={dateLimite} onChange={e => setDL(e.target.value)} /></CCol>
                      </>
                    )}
                  </CRow>
                )}

                {etape === 3 && (
                  <CAlert color="info">Les consignes peuvent être ajoutées après soumission depuis la fiche du devoir.</CAlert>
                )}
              </CForm>

              <div className="d-flex justify-content-between mt-4">
                <CButton color="secondary" variant="ghost" disabled={etape === 0 || saving} onClick={() => setEtape(e => e - 1)}>
                  <CIcon icon={cilArrowLeft} className="me-1" />Précédent
                </CButton>
                {etape < ETAPES.length - 1 ? (
                  <CButton color="primary" onClick={handleNext} disabled={saving}>
                    {saving && <CSpinner size="sm" className="me-1" />}
                    Suivant<CIcon icon={cilArrowRight} className="ms-1" />
                  </CButton>
                ) : (
                  <CButton color="success" onClick={handleSoumettre} disabled={submitting}>
                    {submitting ? <CSpinner size="sm" className="me-1" /> : <CIcon icon={cilCheckCircle} className="me-1" />}
                    Soumettre
                  </CButton>
                )}
              </div>
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </>
  )
}

export default NouveauDevoir
