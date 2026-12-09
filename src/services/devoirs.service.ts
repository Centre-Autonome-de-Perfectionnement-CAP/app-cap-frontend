import HttpService from './http.service.ts'

const BASE = 'devoirs'

const buildUrl = (path: string, params?: Record<string, any>): string => {
  if (!params) return path
  const sp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.append(k, String(v))
  })
  const qs = sp.toString()
  return qs ? `${path}?${qs}` : path
}

// ── Types ─────────────────────────────────────────────────────────────────

export type DevoirStatut =
  | 'brouillon' | 'soumis' | 'valide' | 'rejete' | 'planifie'
  | 'en_cours' | 'termine' | 'cloture' | 'reporte' | 'annule'

export type DevoirType = 'surveille' | 'non_surveille'

export interface Devoir {
  id: number
  uuid: string
  intitule: string
  type: DevoirType
  nature: string
  ponderation: number | null
  statut: DevoirStatut
  date: string | null
  heure_debut: string | null
  duree_minutes: number | null
  date_ouverture: string | null
  date_limite: string | null
  motif_refus: string | null
  session_commune: boolean
  matiere: { id: number | null; libelle: string | null }
  enseignant: { id: number | null; nom: string | null }
  classes: Array<{ id: number; effectif: number }>
  salles?: Array<{ id: number; date: string; heure_debut: string; statut: string }>
  surveillances?: Array<{ agent_id: number; agent_type: string; role: string; statut: string }>
  historique?: Array<{ statut_apres: string; role: string; motif: string | null; le: string }>
  effectif_total?: number
  created_at: string
}

export interface CreateDevoirPayload {
  intitule: string
  type: DevoirType
  nature?: string
  ponderation?: number
  annee_academique_id?: number
  semestre?: number
  matiere_id?: number
  enseignant_id?: number
  division_id?: number
  date?: string
  heure_debut?: string
  duree_minutes?: number
  date_ouverture?: string
  date_limite?: string
  classes: number[]
}

export interface ResultatControle {
  valide: boolean
  blocages: Array<{ code: string; message: string; derogation: boolean; creneaux?: any[] }>
  alertes: Array<{ code: string; message: string }>
  creneaux: Array<{ date: string; heure_debut: string; duree: number; salle_id: number | null; salle: string | null }>
  derogation: boolean
}

export interface EvenementCalendrier {
  id: number
  title: string
  start: string
  end: string
  statut: DevoirStatut
  type: DevoirType
  classes: number[]
  salle: string | null
  enseignant: string | null
  matiere: string | null
}

// ── CRUD ──────────────────────────────────────────────────────────────────

class DevoirsService {

  // Rôles et listes sources
  getMesRoles() {
    return HttpService.get(`${BASE}/mes-roles`)
  }
  getMesClasses(anneeId?: number) {
    return HttpService.get(buildUrl(`${BASE}/mes-classes`, anneeId ? { annee_academique_id: anneeId } : undefined))
  }

  // CRUD devoir
  getDevoirs(params?: Record<string, any>) {
    return HttpService.get(buildUrl(BASE, params))
  }
  getDevoir(id: number) {
    return HttpService.get(`${BASE}/${id}`)
  }
  createDevoir(data: CreateDevoirPayload) {
    return HttpService.post(BASE, data)
  }
  /** Brouillon minimal depuis le wizard (étape 0 : intitulé + type uniquement). */
  createDraft(data: { intitule: string; type: 'surveille' | 'non_surveille'; nature?: string }) {
    return HttpService.post(`${BASE}/draft`, data)
  }
  updateDevoir(id: number, data: Partial<CreateDevoirPayload>) {
    return HttpService.patch(`${BASE}/${id}`, data)
  }
  soumettre(id: number) {
    return HttpService.post(`${BASE}/${id}/soumettre`, {})
  }
  controler(id: number) {
    return HttpService.post(`${BASE}/${id}/controler`, {})
  }
  dupliquer(id: number) {
    return HttpService.post(`${BASE}/${id}/dupliquer`, {})
  }

  // Blocs (auto-save)
  getBlocs(id: number) {
    return HttpService.get(`${BASE}/${id}/blocs`)
  }
  saveBloc(id: number, bloc: string, data: Record<string, any>) {
    return HttpService.patch(`${BASE}/${id}/blocs/${bloc}`, data)
  }

  // Sujet
  deposerSujet(id: number, file: File) {
    const form = new FormData()
    form.append('fichier', file)
    return HttpService.post(`${BASE}/${id}/sujets`, form)
  }
  getSujet(id: number) {
    return HttpService.get(`${BASE}/${id}/sujets`)
  }

  // Modèles
  saveModele(id: number, nom: string, partage = false) {
    return HttpService.post(`${BASE}/${id}/modeles`, { nom, partage })
  }
  createFromModele(modeleId: number) {
    return HttpService.post(`${BASE}/depuis-modele`, { modele_id: modeleId })
  }

  // Validation Division
  getFileAValider(params?: Record<string, any>) {
    return HttpService.get(buildUrl(`${BASE}/validation/file`, params))
  }
  accepter(id: number) {
    return HttpService.post(`${BASE}/${id}/validation/accepter`, {})
  }
  refuser(id: number, motif: string) {
    return HttpService.post(`${BASE}/${id}/validation/refuser`, { motif })
  }
  contreProposer(id: number, data: { date: string; heure_debut: string; salle_id?: number }) {
    return HttpService.post(`${BASE}/${id}/validation/contre-proposition`, data)
  }
  validerLot(ids: number[]) {
    return HttpService.post(`${BASE}/validation/lot`, { ids })
  }
  deplacer(id: number, data: { date: string; heure_debut?: string; motif: string }) {
    return HttpService.post(`${BASE}/${id}/validation/deplacer`, data)
  }
  reporter(id: number, motif: string) {
    return HttpService.post(`${BASE}/${id}/validation/reporter`, { motif })
  }
  annuler(id: number, motif: string) {
    return HttpService.post(`${BASE}/${id}/validation/annuler`, { motif })
  }
  accorderDerogation(id: number, regleCle: string, motif: string) {
    return HttpService.post(`${BASE}/${id}/validation/derogation`, { regle_cle: regleCle, motif })
  }
  getCalendrierDivision(params: { du: string; au: string }) {
    return HttpService.get(buildUrl(`${BASE}/validation/calendrier`, params))
  }
  creerInterim(data: Record<string, any>) {
    return HttpService.post(`${BASE}/interims`, data)
  }

  // Surveillants
  getSurveillantsDisponibles(id: number) {
    return HttpService.get(`${BASE}/${id}/surveillants/disponibles`)
  }
  affecter(id: number, surveillants: Array<{ agent_id: number; agent_type: string; role: string }>) {
    return HttpService.post(`${BASE}/${id}/surveillants`, { surveillants })
  }
  signalerEmpechement(id: number, data: { agent_id: number; agent_type: string; motif: string }) {
    return HttpService.post(`${BASE}/${id}/surveillants/empechement`, data)
  }
  remplacer(id: number, data: Record<string, any>) {
    return HttpService.post(`${BASE}/${id}/surveillants/remplacer`, data)
  }
  getEtatAgents(params: { du: string; au: string }) {
    return HttpService.get(buildUrl(`${BASE}/surveillance/etat-agents`, params))
  }

  // Jour J
  ouvrir(id: number) {
    return HttpService.post(`${BASE}/${id}/ouvrir`, {})
  }
  getApprenants(id: number) {
    return HttpService.get(`${BASE}/${id}/apprenants`)
  }
  emarger(id: number, pointages: Array<{ apprenant_id: number; statut: string; methode?: string }>) {
    return HttpService.post(`${BASE}/${id}/emargement`, { pointages })
  }
  signalerIncident(id: number, data: Record<string, any>) {
    return HttpService.post(`${BASE}/${id}/incidents`, data)
  }
  cloturer(id: number, data: { copies_ramassees: number; observations?: string }) {
    return HttpService.post(`${BASE}/${id}/cloturer`, data)
  }
  getPV(id: number) {
    return HttpService.get(`${BASE}/${id}/pv`)
  }
  validerPV(id: number) {
    return HttpService.post(`${BASE}/${id}/pv/valider`, {})
  }
  confirmerAppui(id: number) {
    return HttpService.post(`${BASE}/${id}/pv/confirmations`, {})
  }
  getPVPdf(id: number): string {
    return `${BASE}/${id}/pv/pdf`
  }
  syncOffline(batch: any[]) {
    return HttpService.post(`${BASE}/sync-offline`, { batch })
  }

  // Dépôts
  deposerTravail(id: number, file: File) {
    const form = new FormData()
    form.append('fichier', file)
    return HttpService.post(`${BASE}/${id}/depots`, form)
  }
  getMonAccuse(id: number) {
    return HttpService.get(`${BASE}/${id}/depots/moi`)
  }
  getRapportDepot(id: number) {
    return HttpService.get(`${BASE}/${id}/depots/rapport`)
  }

  // Calendrier / Dashboard / Audit
  getCalendrier(params: { du: string; au: string }) {
    return HttpService.get(buildUrl(`${BASE}/calendrier`, params))
  }
  getCalendrierClasse(classeId: number, params: { du: string; au: string }) {
    return HttpService.get(buildUrl(`${BASE}/calendrier/classe/${classeId}`, params))
  }
  getCalendrierIcs(params: { du: string; au: string }): string {
    return buildUrl(`${BASE}/calendrier/ics`, params)
  }
  getDashboard(params: { du: string; au: string; division_id?: number }) {
    return HttpService.get(buildUrl(`${BASE}/dashboard`, params))
  }
  getAudit(params?: Record<string, any>) {
    return HttpService.get(buildUrl(`${BASE}/audit`, params))
  }
  preparerNotes(id: number) {
    return HttpService.post(`${BASE}/${id}/notes/preparer`, {})
  }
  getConvocationPdf(surveillanceId: number): string {
    return `${BASE}/surveillance/${surveillanceId}/convocation.pdf`
  }
}

export default new DevoirsService()
