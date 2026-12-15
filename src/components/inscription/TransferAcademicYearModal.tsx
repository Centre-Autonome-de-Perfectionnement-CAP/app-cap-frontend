import React, { useState, useEffect } from 'react'
import {
  CModal,
  CModalHeader,
  CModalTitle,
  CModalBody,
  CModalFooter,
  CButton,
  CFormSelect,
  CFormLabel,
  CFormTextarea,
  CAlert,
  CBadge,
  CSpinner,
} from '@coreui/react'
import type { PendingStudentData, AcademicYear } from '../../types/inscription.types'
import InscriptionService from '../../services/inscription.service'

interface TransferAcademicYearModalProps {
  visible: boolean
  onClose: () => void
  onTransfer: (studentId: number, toAcademicYearId: number, reason: string) => Promise<void>
  student: PendingStudentData | null
}

const TransferAcademicYearModal: React.FC<TransferAcademicYearModalProps> = ({
  visible,
  onClose,
  onTransfer,
  student,
}) => {
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([])
  const [loadingYears, setLoadingYears] = useState(false)
  const [targetYearId, setTargetYearId] = useState<number | ''>('')
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!visible) return
    setLoadingYears(true)
    InscriptionService.academicYears()
      .then((years) => {
        setAcademicYears(years || [])
        // Pré-sélectionner la première année différente de l'actuelle
        const other = (years || []).find(
          (y: AcademicYear) => y.id !== student?.academic_year_id,
        )
        setTargetYearId(other ? other.id : '')
      })
      .catch(() => setError('Impossible de charger les années académiques.'))
      .finally(() => setLoadingYears(false))
  }, [visible, student?.academic_year_id])

  useEffect(() => {
    if (student) {
      setReason('')
      setError(null)
    }
  }, [student])

  if (!student) return null

  const currentYearLabel =
    academicYears.find((y) => y.id === student.academic_year_id)?.libelle ??
    (student.academic_year_id ? `Année #${student.academic_year_id}` : '-')

  const handleTransfer = async () => {
    if (!targetYearId) {
      setError("Veuillez sélectionner une année académique de destination.")
      return
    }
    if (targetYearId === student.academic_year_id) {
      setError("Le dossier est déjà rattaché à cette année académique.")
      return
    }
    setLoading(true)
    setError(null)
    try {
      await onTransfer(student.id, targetYearId as number, reason)
      onClose()
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Erreur lors du transfert d'année académique.",
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <CModal visible={visible} onClose={onClose} backdrop="static">
      <CModalHeader>
        <CModalTitle>Changer l&apos;année académique</CModalTitle>
      </CModalHeader>

      <CModalBody>
        {error && (
          <CAlert color="danger" dismissible onClose={() => setError(null)}>
            {error}
          </CAlert>
        )}

        <div className="p-3 bg-light rounded mb-3">
          <div className="fw-bold fs-6">
            {student.last_name} {student.first_name}
          </div>
          <div className="text-muted small">
            Filière : {student.department || 'N/A'} &nbsp;|&nbsp; Code : {student.tracking_code}
          </div>
          <div className="mt-2 d-flex align-items-center gap-2">
            <span className="small text-muted">Année actuelle :</span>
            <CBadge color="warning">{currentYearLabel}</CBadge>
          </div>
        </div>

        {loadingYears ? (
          <div className="text-center py-3">
            <CSpinner size="sm" /> Chargement des années…
          </div>
        ) : (
          <div className="mb-3">
            <CFormLabel className="fw-semibold">
              Année académique de destination *
            </CFormLabel>
            <CFormSelect
              value={targetYearId}
              onChange={(e) => setTargetYearId(Number(e.target.value))}
              disabled={loading}
            >
              <option value="">- Sélectionner -</option>
              {academicYears.map((y) => (
                <option
                  key={y.id}
                  value={y.id}
                  disabled={y.id === student.academic_year_id}
                >
                  {y.libelle}
                  {y.id === student.academic_year_id ? ' (Actuelle)' : ''}
                </option>
              ))}
            </CFormSelect>
          </div>
        )}

        <div className="mb-3">
          <CFormLabel className="fw-semibold">Motif du transfert (optionnel)</CFormLabel>
          <CFormTextarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Ex : Candidature initialement classée dans la mauvaise année académique…"
            disabled={loading}
          />
          <div className="form-text">
            Ce motif sera conservé dans l&apos;historique du dossier.
          </div>
        </div>
      </CModalBody>

      <CModalFooter>
        <CButton color="secondary" onClick={onClose} disabled={loading}>
          Annuler
        </CButton>
        <CButton
          color="primary"
          onClick={handleTransfer}
          disabled={loading || !targetYearId || targetYearId === student.academic_year_id}
        >
          {loading ? (
            <>
              <CSpinner size="sm" className="me-1" />
              Transfert…
            </>
          ) : (
            'Confirmer le transfert'
          )}
        </CButton>
      </CModalFooter>
    </CModal>
  )
}

export default TransferAcademicYearModal
