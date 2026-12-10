// src/views/pages/devoirs/hooks/useAnneeAcademiqueDevoirs.ts
// Même pattern que Notes : hook useAnneeAcademiquesData + année courante par défaut.

import { useState, useEffect } from 'react'
import InscriptionService from '@/services/inscription.service'

export interface AnneeAcademique {
  id: number
  libelle: string
  academic_year?: string
  is_current?: boolean
}

export interface UseAnneeAcademiqueResult {
  annees:             AnneeAcademique[]
  anneeSelectionnee:  number | null
  setAnneeSelectionnee: (id: number | null) => void
  loading:            boolean
  /** Options formatées pour react-select */
  options:            { value: number | null; label: string }[]
}

const useAnneeAcademiqueDevoirs = (): UseAnneeAcademiqueResult => {
  const [annees, setAnnees]                       = useState<AnneeAcademique[]>([])
  const [anneeSelectionnee, setAnneeSelectionnee] = useState<number | null>(null)
  const [loading, setLoading]                     = useState(true)

  useEffect(() => {
    InscriptionService.academicYears()
      .then((data: any) => {
        const list: AnneeAcademique[] = Array.isArray(data) ? data : (data?.data ?? [])
        setAnnees(list)

        // Année courante par défaut (is_current) ou la plus récente
        const courante = list.find(a => a.is_current) ?? list[list.length - 1]
        if (courante) setAnneeSelectionnee(courante.id)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const options = [
    { value: null, label: 'Toutes les années' },
    ...annees.map(a => ({
      value: a.id,
      label: a.libelle ?? a.academic_year ?? `Année #${a.id}`,
    })),
  ]

  return { annees, anneeSelectionnee, setAnneeSelectionnee, loading, options }
}

export default useAnneeAcademiqueDevoirs
