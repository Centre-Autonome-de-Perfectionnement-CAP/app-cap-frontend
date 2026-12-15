import React, { useState, useEffect, useCallback } from 'react'
import type { SingleValue } from 'react-select'
import { CCard, CCardHeader, CCardBody, CAlert } from '@coreui/react'
import {
  PendingStudentsTable,
  PendingStudentsToolbar,
  StudentsFilter,
  ValidatedStudentsModal,
  TransferWaveModal,
} from '../../../components/inscription'
import TransferAcademicYearModal from '../../../components/inscription/TransferAcademicYearModal'
import { Pagination, LoadingSpinner } from '../../../components/common'
import usePendingStudentsData from '../../../hooks/inscription/usePendingSudentsData'
import { useDebounce } from '../../../hooks/common'
import Swal from 'sweetalert2'
import InscriptionService from '../../../services/inscription.service'
import { friendlyError } from '../../../components/common/ActionResult'
import type { PendingStudentData } from '../../../types/inscription.types'

interface SelectOption {
  value: string | number
  label: string
}

interface StudentMailData {
  studentId: number
  opinionCuca?: string
  commentaireCuca?: string
  opinionCuo?: string
  commentaireCuo?: string
}


const PendingStudents: React.FC = () => {
  const {
    pendingStudents,
    filterOptions,
    selectedFiliere,
    setSelectedFiliere,
    selectedYear,
    setSelectedYear,
    selectedEntryDiploma,
    setSelectedEntryDiploma,
    selectedCohort,
    setSelectedCohort,
    selectedStatut,
    setSelectedStatut,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    totalPages,
    loading,
    error,
    sendStudentMail,
    exportData,
    updateStudentStatus,
    updateStudentLevel,
    renamePiece,
    transferWave,
    deleteStudent,
    transferAcademicYear,
    authorizeComplement,
    revokeComplement,
  } = usePendingStudentsData()

  const [editedData, setEditedData] = useState<PendingStudentData[]>(pendingStudents)
  const [localSearchQuery, setLocalSearchQuery] = useState<string>(searchQuery)
  const [selectedStudents, setSelectedStudents] = useState<number[]>([])
  const [showValidatedStudentsModal, setShowValidatedStudentsModal] = useState(false)
  const [transferModalStudent, setTransferModalStudent] = useState<PendingStudentData | null>(null)
  const [transferYearModalStudent, setTransferYearModalStudent] = useState<PendingStudentData | null>(null)

  const debouncedSearchQuery = useDebounce(localSearchQuery, 300)

  const opinionOptions: SelectOption[] = [
    { value: 'Favorable', label: 'Favorable' },
    { value: 'Défavorable', label: 'Défavorable' },
  ]

  const selectedFiliereOption = filterOptions.filieres.find(
    (f) => {
      if (typeof f === 'string') return f === selectedFiliere
      return String(f.id) === selectedFiliere
    }
  )
  const filiereName = selectedFiliereOption
    ? typeof selectedFiliereOption === 'string'
      ? selectedFiliereOption
      : (selectedFiliereOption.name || selectedFiliereOption.title || selectedFiliereOption.libelle || '')
    : ''
  const isSpecialFiliere: boolean = filiereName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .includes('prepa')

    console.log(isSpecialFiliere, filiereName)

  useEffect(() => {
    setSearchQuery(debouncedSearchQuery)
    setCurrentPage(1)
  }, [debouncedSearchQuery, setSearchQuery, setCurrentPage])

  useEffect(() => {
    setEditedData(pendingStudents)
  }, [pendingStudents])

  const handleFilterChange = useCallback(
    (name: string, option: SingleValue<SelectOption>): void => {
      const value = option ? String(option.value) : 'all'
      if (name === 'filiere') setSelectedFiliere(value)
      if (name === 'year') setSelectedYear(value)
      if (name === 'entryDiploma') setSelectedEntryDiploma(value)
      if (name === 'cohort') setSelectedCohort(value)
      if (name === 'statut') setSelectedStatut(value)
      setCurrentPage(1)
    },
    [
      setSelectedFiliere,
      setSelectedYear,
      setSelectedEntryDiploma,
      setSelectedCohort,
      setSelectedStatut,
      setCurrentPage,
    ]
  )

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>): void => {
      setLocalSearchQuery(e.target.value)
    },
    []
  )

  const handleOpenDocument = useCallback(async (documentUrl: string): Promise<void> => {
    if (documentUrl) {
      const { openFileInNewTab } = await import('../../../utils/fileViewer')
      openFileInNewTab(documentUrl)
    }
  }, [])

  const handleOpinionChange = useCallback(
    (studentId: number, type: string, value: string): void => {
      setEditedData((prev) =>
        prev.map((student) => {
          if (student.id === studentId) {
            const updatedStudent = { ...student, [type]: value }
            // Ne pas écraser le commentaire existant, juste mettre à jour l'opinion
            return updatedStudent
          }
          return student
        })
      )
    },
    []
  )

  const handleCommentChange = useCallback(
    (studentId: number, type: string, value: string): void => {
      setEditedData((prev) =>
        prev.map((student) => {
          if (student.id === studentId) {
            const updatedStudent = { ...student }
            if (type === 'commentaireCuca') {
              updatedStudent.commentaireCuca = value
            } else if (type === 'commentaireCuo') {
              updatedStudent.commentaireCuo = value
            }
            return updatedStudent
          }
          return student
        })
      )
    },
    []
  )

  const handleSelectStudent = useCallback((studentId: number): void => {
    const student = editedData.find(s => s.id === studentId);
    if (!student) return;
    const hasCucaComplete = student.opinionCuca && student.commentaireCuca;
    const hasCuoComplete = student.opinionCuo && student.commentaireCuo;
    
    if (!hasCucaComplete && !hasCuoComplete) {
      return;
    }
    
    setSelectedStudents((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    )
  }, [editedData])

  const handleSelectAll = useCallback(
    (checked: boolean): void => {
      if (checked) {
        const selectableStudents = editedData.filter(student => {
          const hasCucaComplete = student.opinionCuca && student.commentaireCuca;
          const hasCuoComplete = student.opinionCuo && student.commentaireCuo;
          return hasCucaComplete || hasCuoComplete;
        });
        setSelectedStudents(selectableStudents.map(s => s.id));
      } else {
        setSelectedStudents([]);
      }
    },
    [editedData]
  )

  const handleStatusChange = useCallback(
    async (
      studentId: number,
      field: 'exonere' | 'sponsorise',
      checked: boolean
    ): Promise<void> => {
      const result = await updateStudentStatus(studentId, field, checked)
      if (result.success) {
        setEditedData((prev) =>
          prev.map((student) =>
            student.id === studentId
              ? { ...student, [field]: checked ? 'Oui' : 'Non' }
              : student
          )
        )
        Swal.fire({
          icon: 'success',
          title: 'Succès',
          text: `Statut ${field === 'exonere' ? 'exonéré' : 'sponsorisé'} mis à jour avec succès.`,
          timer: 1500,
          showConfirmButton: false,
        })
      } else {
        const errorMessage =
          !result.success && result.error
            ? typeof result.error === 'string'
              ? result.error
              : result.error?.message
            : 'Impossible de mettre à jour le statut.'
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: errorMessage,
        })
      }
    },
    [updateStudentStatus]
  )

  const handleLevelChange = useCallback(
    async (studentId: number, level: string): Promise<void> => {
      if (!level.trim()) return
      const result = await updateStudentLevel(studentId, level)
      if (!result.success) {
        const errorMessage =
          !result.success && result.error
            ? typeof result.error === 'string'
              ? result.error
              : result.error?.message
            : 'Impossible de mettre à jour le niveau.'
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: errorMessage,
        })
      }
    },
    [updateStudentLevel]
  )

  const handleSendMail = useCallback(
    async (_type: string): Promise<void> => {
      if (selectedStudents.length === 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Sélection requise',
          text: 'Veuillez sélectionner au moins un étudiant.',
        })
        return
      }

      const studentsData: StudentMailData[] = selectedStudents.map((studentId) => {
        const student = editedData.find((s) => s.id === studentId)
        return {
          studentId,
          opinionCuca: student?.opinionCuca,
          commentaireCuca: student?.commentaireCuca,
          opinionCuo: student?.opinionCuo,
          commentaireCuo: student?.commentaireCuo,
        }
      })

      const result = await sendStudentMail(studentsData)
      if (result.success) {
        Swal.fire({
          icon: 'success',
          title: 'Succès',
          text: `Mail${selectedStudents.length > 1 ? 's' : ''} envoyé${selectedStudents.length > 1 ? 's' : ''} avec succès.`,
        })
        setSelectedStudents([])
      } else {
        const errorMessage =
          !result.success && result.error
            ? typeof result.error === 'string'
              ? result.error
              : result.error?.message
            : "Échec de l'envoi du mail."
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: errorMessage,
        })
      }
    },
    [selectedStudents, editedData, sendStudentMail]
  )

  const handleExport = useCallback(
    async (format: string): Promise<void> => {
      if (format === 'emails') {
        // Pour l'export des emails, on n'a besoin que de l'année académique
        if (selectedYear === 'all') {
          Swal.fire({
            icon: 'warning',
            title: 'Sélection requise',
            text: "Veuillez sélectionner une année académique avant d'exporter les emails.",
          })
          return
        }
      } else if (format.startsWith('validated-students-')) {
        // Pour l'export des étudiants validés par type, seule l'année académique est nécessaire
        if (selectedYear === 'all') {
          Swal.fire({
            icon: 'warning',
            title: 'Sélection requise',
            text: "Veuillez sélectionner une année académique avant d'exporter les étudiants validés.",
          })
          return
        }
      } else {
        // Pour les autres exports, année et filière sont obligatoires, cohorte optionnelle
        if (selectedYear === 'all' || selectedFiliere === 'all') {
          Swal.fire({
            icon: 'warning',
            title: 'Sélection requise',
            text: "Veuillez sélectionner une année académique et une filière avant d'exporter.",
          })
          return
        }
      }

      Swal.fire({
        title: 'Exportation en cours...',
        text: 'Veuillez patienter',
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading()
        }
      })

      const result = await exportData(format)
      
      Swal.close()
      
      if (result.success && result.url) {
        const link = document.createElement('a')
        link.href = result.url
        link.download = result.filename || `export_${format}_${Date.now()}`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        window.URL.revokeObjectURL(result.url)
        
        const successMessage = format.startsWith('validated-students-') 
          ? 'Export des étudiants validés réussi.'
          : `Exportation en ${format} réussie.`
        
        Swal.fire({
          icon: 'success',
          title: 'Succès',
          text: successMessage,
          timer: 1500,
          showConfirmButton: false,
        })
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: (result as any).error ? (typeof (result as any).error === 'string' ? (result as any).error : (result as any).error?.message) || "Échec de l'export." : "Échec de l'export.",
        })
      }
    },
    [selectedYear, selectedFiliere, selectedCohort, exportData]
  )

  const handleValidatedStudentsExport = useCallback(
    async (type: string): Promise<void> => {
      await handleExport(`validated-students-${type}`)
    },
    [handleExport]
  )

  const handleTransferWave = useCallback(
    async (studentId: number, toWave: number, reason: string): Promise<void> => {
      const result = await transferWave(studentId, toWave, reason)
      if (result.success) {
        setEditedData(prev =>
          prev.map(s => {
            if (s.id !== studentId) return s
            const newHistory = [
              ...(s.transfer_history || []),
              {
                from_wave: s.initial_wave || 1,
                to_wave: toWave,
                transferred_at: new Date().toISOString(),
                transferred_by: 'Administrateur',
                reason: reason || undefined,
              },
            ]
            return { ...s, transferred_from_wave: s.initial_wave || 1, initial_wave: toWave, transfer_history: newHistory }
          })
        )
        Swal.fire({
          icon: 'success',
          title: 'Transfert effectué',
          text: `Dossier transféré vers la Vague ${toWave} avec succès.`,
          timer: 2000,
          showConfirmButton: false,
        })
      } else {
        const errMsg = result.error
          ? (typeof result.error === 'string' ? result.error : result.error?.message)
          : 'Erreur lors du transfert de vague.'
        Swal.fire({ icon: 'error', title: 'Erreur', text: errMsg })
      }
    },
    [transferWave]
  )

  const handleTransferAcademicYear = useCallback(
    async (studentId: number, toAcademicYearId: number, reason: string): Promise<void> => {
      const result = await transferAcademicYear(studentId, toAcademicYearId, reason)
      if (result.success) {
        setEditedData(prev => prev.map(s => s.id === studentId ? { ...s, academic_year_id: toAcademicYearId } : s))
        Swal.fire({
          icon: 'success',
          title: 'Année académique mise à jour',
          text: 'Le dossier a bien été déplacé vers la nouvelle année académique.',
          timer: 2500,
          showConfirmButton: false,
        })
      } else {
        const errMsg = result.error
          ? (typeof result.error === 'string' ? result.error : (result.error as any)?.message)
          : "Erreur lors du transfert d'année académique."
        Swal.fire({ icon: 'error', title: 'Erreur', text: errMsg })
      }
    },
    [transferAcademicYear]
  )

  // Candidats qui n'ont pas reçu leur fiche de confirmation (email arrivé sans
  // le PDF) : nouvelle fiche par email et WhatsApp, message adapté.
  const handleResendFiche = useCallback(async (student: PendingStudentData): Promise<void> => {
    const name = [student.first_name, student.last_name].filter(Boolean).join(' ') || 'ce candidat'
    const confirm = await Swal.fire({
      icon: 'question',
      title: 'Renvoyer la fiche de confirmation ?',
      text: `La fiche sera régénérée et envoyée à ${name} par email et WhatsApp.`,
      showCancelButton: true,
      confirmButtonText: 'Renvoyer',
      cancelButtonText: 'Annuler',
    })
    if (!confirm.isConfirmed) return
    Swal.fire({ title: 'Envoi en cours…', allowOutsideClick: false, didOpen: () => Swal.showLoading() })
    try {
      const res = await InscriptionService.resendConfirmationFiche(student.id)
      Swal.fire({ icon: 'success', title: 'Fiche renvoyée', text: res?.message || 'La fiche a été renvoyée par email et WhatsApp.' })
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Envoi impossible', text: friendlyError(e) })
    }
  }, [])

  // Suppression définitive : dossier, pièces et fiche de confirmation.
  const handleDelete = useCallback(async (student: PendingStudentData): Promise<void> => {    const name = [student.first_name, student.last_name].filter(Boolean).join(' ') || 'ce candidat'
    const confirm = await Swal.fire({
      icon: 'warning',
      title: 'Supprimer définitivement ce dossier ?',
      text: `Le dossier de ${name}${student.tracking_code ? ` (${student.tracking_code})` : ''}, ses pièces et sa fiche de confirmation seront effacés. Cette action est irréversible.`,
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      confirmButtonColor: '#e55353',
      cancelButtonText: 'Annuler',
      focusCancel: true,
    })
    if (!confirm.isConfirmed) return
    Swal.fire({ title: 'Suppression en cours…', allowOutsideClick: false, didOpen: () => Swal.showLoading() })
    try {
      await deleteStudent(student.id)
      setSelectedStudents(prev => prev.filter(id => id !== student.id))
      Swal.fire({ icon: 'success', title: 'Dossier supprimé', timer: 2000, showConfirmButton: false })
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Suppression impossible', text: friendlyError(e) })
    }
  }, [deleteStudent])

  // Autoriser / révoquer le complément de dossier hors période.
  const handleToggleComplementAuthorization = useCallback(async (student: PendingStudentData): Promise<void> => {
    const name = [student.first_name, student.last_name].filter(Boolean).join(' ') || 'ce candidat'
    const isAuthorized = student.complement_authorized

    const confirm = await Swal.fire({
      icon: isAuthorized ? 'warning' : 'question',
      title: isAuthorized ? 'Révoquer l\'autorisation ?' : 'Autoriser le complément ?',
      text: isAuthorized
        ? `L'autorisation de ${name} (${student.tracking_code}) sera révoquée avant qu'il l'utilise.`
        : `${name} (${student.tracking_code}) pourra compléter son dossier même hors période. L'autorisation est à usage unique.`,
      showCancelButton: true,
      confirmButtonText: isAuthorized ? 'Révoquer' : 'Autoriser',
      confirmButtonColor: isAuthorized ? '#e55353' : '#2eb85c',
      cancelButtonText: 'Annuler',
    })
    if (!confirm.isConfirmed) return

    try {
      if (isAuthorized) {
        await revokeComplement(student.id)
        setEditedData(prev => prev.map(s => s.id === student.id ? { ...s, complement_authorized: false } : s))
        Swal.fire({ icon: 'success', title: 'Autorisation révoquée', timer: 2000, showConfirmButton: false })
      } else {
        await authorizeComplement(student.id)
        setEditedData(prev => prev.map(s => s.id === student.id ? { ...s, complement_authorized: true } : s))
        Swal.fire({ icon: 'success', title: 'Autorisation accordée', text: `${name} peut maintenant compléter son dossier.`, timer: 2500, showConfirmButton: false })
      }
    } catch (e) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: friendlyError(e) })
    }
  }, [authorizeComplement, revokeComplement])

  return (
    <CCard className="mb-4 shadow-sm">
      <CCardHeader>
        <span className="fw-bold">Étudiants en Attente</span>
      </CCardHeader>
      <CCardBody>
        {error && <CAlert color="danger">{error}</CAlert>}

        <StudentsFilter
          filterOptions={filterOptions}
          selectedYear={selectedYear}
          selectedFiliere={selectedFiliere}
          selectedEntryDiploma={selectedEntryDiploma}
          selectedCohort={selectedCohort}
          selectedStatut={selectedStatut}
          searchQuery={localSearchQuery}
          onFilterChange={handleFilterChange}
          onSearchChange={handleSearchChange}
          showSearch={true}
          showCohort={true}
          showStatut={true}
        />
        <PendingStudentsToolbar
          selectedStudentsCount={selectedStudents.length}
          isSpecialFiliere={isSpecialFiliere}
          onSendMail={handleSendMail}
          onExport={handleExport}
          onShowValidatedStudentsModal={() => setShowValidatedStudentsModal(true)}
        />
        {loading ? (
          <LoadingSpinner message="Chargement des étudiants..." />
        ) : (
          <>
            <PendingStudentsTable
              students={editedData}
              currentPage={currentPage}
              selectedStudents={selectedStudents}
              isSpecialFiliere={isSpecialFiliere}
              opinionOptions={opinionOptions}
              onSelectAll={handleSelectAll}
              onSelectStudent={handleSelectStudent}
              onOpenDocument={handleOpenDocument}
              onOpinionChange={handleOpinionChange}
              onCommentChange={handleCommentChange}
              onStatusChange={handleStatusChange}
              onLevelChange={handleLevelChange}
              onRenamePiece={renamePiece}
              onTransferWave={(student) => setTransferModalStudent(student)}
              onTransferAcademicYear={(student) => setTransferYearModalStudent(student)}
              onResendFiche={handleResendFiche}
              onToggleComplementAuthorization={handleToggleComplementAuthorization}
              onDelete={handleDelete}
            />
            {totalPages > 1 && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
              />
            )}
          </>
        )}
      </CCardBody>

      <ValidatedStudentsModal
        visible={showValidatedStudentsModal}
        onClose={() => setShowValidatedStudentsModal(false)}
        onExport={handleValidatedStudentsExport}
      />

      <TransferWaveModal
        visible={!!transferModalStudent}
        onClose={() => setTransferModalStudent(null)}
        student={transferModalStudent}
        onTransfer={handleTransferWave}
      />

      <TransferAcademicYearModal
        visible={!!transferYearModalStudent}
        onClose={() => setTransferYearModalStudent(null)}
        student={transferYearModalStudent}
        onTransfer={handleTransferAcademicYear}
      />
    </CCard>
  )
}

export default PendingStudents
