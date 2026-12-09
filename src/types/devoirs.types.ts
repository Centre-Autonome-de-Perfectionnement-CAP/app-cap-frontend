// src/types/devoirs.types.ts
// Types partagés du module CAP Devoirs

export type DevoirStatut =
  | 'brouillon' | 'soumis' | 'valide' | 'rejete' | 'planifie'
  | 'en_cours' | 'termine' | 'cloture' | 'reporte' | 'annule'

export type DevoirType = 'surveille' | 'non_surveille'
export type DevoirNature = 'devoir' | 'composition' | 'controle_continu' | 'travail'
export type SurveillanceStatut = 'assignee' | 'acceptee' | 'empechement' | 'remplacee' | 'liberee'
export type SurveillanceRole = 'principal' | 'appui'

export interface DevoirClasse {
  id: number
  effectif: number
}

export interface DevoirSalle {
  id: number
  date: string
  heure_debut: string
  statut: 'souhaitee' | 'reservee' | 'liberee'
}

export interface DevoirSurveillance {
  agent_id: number
  agent_type: string
  role: SurveillanceRole
  statut: SurveillanceStatut
}

export interface DevoirHistorique {
  statut_apres: DevoirStatut
  role: string
  motif: string | null
  le: string
}

export interface Devoir {
  id: number
  uuid: string
  intitule: string
  type: DevoirType
  nature: DevoirNature
  ponderation: number | null
  statut: DevoirStatut
  date: string | null
  heure_debut: string | null
  duree_minutes: number | null
  date_ouverture: string | null
  date_limite: string | null
  motif_refus: string | null
  contre_proposition: { date?: string; heure_debut?: string; salle_id?: number } | null
  session_commune: boolean
  matiere: { id: number | null; libelle: string | null }
  enseignant: { id: number | null; nom: string | null }
  classes?: DevoirClasse[]
  salles?: DevoirSalle[]
  surveillances?: DevoirSurveillance[]
  historique?: DevoirHistorique[]
  effectif_total?: number
  created_at: string
}

export interface BlocIdentification {
  intitule: string
  type: DevoirType
  nature?: DevoirNature
  ponderation?: number
}

export interface BlocRattachement {
  annee_academique_id?: number
  semestre?: 1 | 2
  matiere_id?: number
  enseignant_id?: number
  classes: number[]
}

export interface BlocCalendrier {
  date?: string
  heure_debut?: string
  duree_minutes?: number
  date_ouverture?: string
  date_limite?: string
}

export interface BlocConsignes {
  documents_autorises?: boolean
  calculatrice?: boolean
  materiel?: string
  barème?: string
  consignes_particulieres?: string
  formats_depot?: string[]
  accepter_tardifs?: boolean
  penalite_retard?: number
}

export interface BlocsDevoir {
  identification: BlocIdentification
  rattachement: BlocRattachement
  calendrier: BlocCalendrier
  lieu: { salle_id?: number; statut?: string }
  consignes: BlocConsignes
  sujet_depose: boolean
}

export interface Blocage {
  code: string
  message: string
  derogation: boolean
  creneaux?: CreneauPropose[]
}

export interface CreneauPropose {
  date: string
  heure_debut: string
  duree: number
  salle_id: number | null
  salle: string | null
}

export interface ResultatControle {
  valide: boolean
  blocages: Blocage[]
  alertes: Array<{ code: string; message: string }>
  creneaux: CreneauPropose[]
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

export interface SurveillantDisponible {
  agent_id: number
  agent_type: string
  nom: string
  nb_semaine: number
  minutes_semaine: number
}

export interface PointageEmargement {
  apprenant_id: number
  statut: 'present' | 'absent' | 'retard'
  pointe_le?: string
}

export interface AccuseDepot {
  numero: string
  devoir_id: number
  apprenant_id: number
  fichier: string
  taille: number
  depose_le: string
  tardif: boolean
  penalite: number | null
}

export interface DashboardIndicateurs {
  periode: { du: string; au: string }
  division_id: number | null
  total: number
  par_statut: Record<DevoirStatut, number>
  par_semaine: Record<string, number>
  surveillance: { empechements: number; remplacements: number }
  non_surveille: { total: number; avec_depot: number; taux_depot: number }
  incidents: Record<string, number>
  delai_moyen_heures: number | null
}
