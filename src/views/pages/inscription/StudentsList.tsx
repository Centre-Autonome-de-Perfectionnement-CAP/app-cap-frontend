// ============================================================
// FICHIER : src/views/inscription/StudentsList.tsx
// ACTION  : REMPLACER tout le contenu du fichier par ceci
// ============================================================

import React, { useState, useCallback } from 'react'
import { CButton, CCard, CCardHeader, CCardBody, CAlert, CSpinner } from '@coreui/react'
import Select from 'react-select'
import {
  StudentsFilter,
  StudentTable,
  StudentDetailsModal,
  StudentEditModal,
  GroupCreationModal,
  WhatsAppBroadcastModal,
} from '../../../components/inscription'
import TransferAcademicYearModal from '../../../components/inscription/TransferAcademicYearModal'
import { LoadingSpinner, Pagination } from '../../../components/common'
import { useDebounce } from '../../../hooks/common'
import {
  useStudentsListData,
  useStudentDetails,
  useStudentEdit,
  useGroupCreation,
} from '../../../hooks/inscription'
import InscriptionService from '../../../services/inscription.service'
import Swal from 'sweetalert2'

const StudentsList = () => {
  const {
    students,
    filterOptions,
    selectedYear,
    setSelectedYear,
    selectedFiliere,
    setSelectedFiliere,
    selectedEntryDiploma: _selectedEntryDiploma,
    selectedRedoublant,
    setSelectedRedoublant,
    selectedNiveau,
    setSelectedNiveau,
    selectedCohort,
    setSelectedCohort,
    searchQuery,
    setSearchQuery,
    currentPage,
    setCurrentPage,
    totalPages,
    studentDetails: studentDetailsFromHook,
    getStudentDetails: getStudentDetailsFromHook,
    updateStudent,
    loading,
    loadedOnce,
    error,
  } = useStudentsListData()

  const [localSearchQuery, setLocalSearchQuery]   = useState(searchQuery)
  const [hasExistingGroups, setHasExistingGroups] = useState(false)
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false)
  const [capExporting, setCapExporting]           = useState(false)
  const debouncedSearchQuery = useDebounce(localSearchQuery, 300)

  // ── Passage en année supérieure ──────────────────────────────────────────
  const [showAdvanceModal, setShowAdvanceModal]       = useState(false)
  const [selectedStudentIds, setSelectedStudentIds]   = useState<number[]>([])
  const [advanceTargetYear, setAdvanceTargetYear]     = useState('')
  const [advanceTargetDept, setAdvanceTargetDept]     = useState('')
  const [advanceTargetLevel, setAdvanceTargetLevel]   = useState('')
  const [advanceReason, setAdvanceReason]             = useState('')
  const [advancing, setAdvancing]                     = useState(false)

  // ── Tous les étudiants filtrés (pour le modal de passage) ────────────────
  const [allFilteredStudents, setAllFilteredStudents]   = useState<any[]>([])
  const [loadingAllStudents, setLoadingAllStudents]     = useState(false)

  // ── Changer d'année académique ───────────────────────────────────────────
  const [transferYearStudent, setTransferYearStudent] = useState<any | null>(null)

  // ── Responsable ──────────────────────────────────────────────────────────
  // Map { classGroupName → personal_information_id } du responsable de chaque groupe
  const [groupResponsibleMap, setGroupResponsibleMap] = useState<Record<string, number>>({})
  const [assigningId, setAssigningId]                 = useState<number | null>(null)

  /**
   * Reconstruit la map à partir de la liste des étudiants.
   * Clé   : classGroupName  (ex: "A", "B")
   * Valeur : personal_information_id du responsable
   */
  const buildGroupResponsibleMap = useCallback((studentList: typeof students) => {
    const map: Record<string, number> = {}
    studentList?.forEach((s: any) => {
      const isResp = s.isClassResponsible === true || s.role_id === 9
      if (isResp && s.classGroupName) {
        // ✅ On stocke personal_information_id (pas pending_students.id)
        const piId = s.personal_information_id ?? s.id
        map[s.classGroupName] = piId
      }
    })
    setGroupResponsibleMap(map)
  }, [])

  React.useEffect(() => {
    buildGroupResponsibleMap(students)
  }, [students, buildGroupResponsibleMap])

  /**
   * Assigner ou retirer le rôle de responsable.
   * @param personalInfoId  personal_information.id de l'étudiant ciblé
   * @param isCurrently     true = retirer, false = nommer
   */
  const handleAssignResponsible = useCallback(
    async (personalInfoId: number, isCurrently: boolean) => {
      const action      = isCurrently ? 'retirer' : 'nommer'
      const confirmText = isCurrently
        ? 'Cet étudiant ne sera plus responsable de classe.'
        : 'Cet étudiant deviendra responsable de classe et recevra un accès.'

      const result = await Swal.fire({
        title: isCurrently ? 'Retirer le responsable ?' : 'Nommer responsable ?',
        text: confirmText,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: `Oui, ${action}`,
        cancelButtonText: 'Annuler',
      })

      if (!result.isConfirmed) return

      setAssigningId(personalInfoId)
      try {
        if (isCurrently) {
          await InscriptionService.removeClassResponsible(personalInfoId)
        } else {
          await InscriptionService.assignClassResponsible(personalInfoId)
        }

        await Swal.fire({
          icon: 'success',
          title: 'Succès',
          text: isCurrently
            ? 'Le rôle de responsable a été retiré.'
            : 'L\'étudiant a été nommé responsable de classe.',
          timer: 1800,
          showConfirmButton: false,
        })

        window.location.reload()

      } catch (err: any) {
        Swal.fire({
          icon: 'error',
          title: 'Erreur',
          text: err?.response?.data?.message || err?.message || `Impossible de ${action} le responsable.`,
        })
      } finally {
        setAssigningId(null)
      }
    },
    []
  )
  // ─────────────────────────────────────────────────────────────────────────

  // ── Sélection pour passage en année supérieure ───────────────────────────
  const toggleSelectStudent = useCallback((id: number) => {
    setSelectedStudentIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }, [])

  const selectAllStudents = useCallback(() => {
    setSelectedStudentIds(allFilteredStudents.map((s: any) => s.id))
  }, [allFilteredStudents])

  const clearSelection = useCallback(() => setSelectedStudentIds([]), [])

  // Ouvre le modal et charge TOUS les étudiants filtrés (sans pagination)
  const openAdvanceModal = useCallback(async () => {
    setShowAdvanceModal(true)
    setLoadingAllStudents(true)
    try {
      const res = await InscriptionService.studentsList(
        selectedYear, selectedFiliere, 'all', selectedRedoublant,
        selectedNiveau, 1, searchQuery, 10000, selectedCohort
      )
      setAllFilteredStudents(res.data || [])
    } catch {
      setAllFilteredStudents(students) // fallback page courante
    } finally {
      setLoadingAllStudents(false)
    }
  }, [selectedYear, selectedFiliere, selectedRedoublant, selectedNiveau, searchQuery, selectedCohort, students])

  const handleBulkAdvance = useCallback(async () => {
    if (!advanceTargetYear || !advanceTargetDept || !advanceTargetLevel) {
      Swal.fire({ icon: 'warning', title: 'Champs requis', text: 'Sélectionnez l\'année, la filière et le niveau cibles.' })
      return
    }
    if (selectedStudentIds.length === 0) {
      Swal.fire({ icon: 'warning', title: 'Aucun étudiant', text: 'Sélectionnez au moins un étudiant.' })
      return
    }
    setAdvancing(true)
    try {
      const res = await InscriptionService.bulkAdvance({
        pending_student_ids:     selectedStudentIds,
        target_academic_year_id: parseInt(advanceTargetYear),
        target_department_id:    parseInt(advanceTargetDept),
        target_level:            advanceTargetLevel,
        reason:                  advanceReason || undefined,
      })
      const { advanced, skipped, errors } = res.data
      setShowAdvanceModal(false)
      clearSelection()
      setAdvanceTargetYear(''); setAdvanceTargetDept(''); setAdvanceTargetLevel(''); setAdvanceReason('')
      Swal.fire({
        icon: errors.length > 0 ? 'warning' : 'success',
        title: 'Passage effectué',
        html: `<b>${advanced}</b> étudiant(s) passé(s) avec succès.<br>${skipped > 0 ? `<b>${skipped}</b> ignoré(s) (déjà inscrit).` : ''}${errors.length > 0 ? `<br><b>${errors.length}</b> erreur(s).` : ''}`,
      })
    } catch (e: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message || 'Impossible d\'effectuer le passage.' })
    } finally {
      setAdvancing(false)
    }
  }, [selectedStudentIds, advanceTargetYear, advanceTargetDept, advanceTargetLevel, advanceReason, clearSelection])
  // ─────────────────────────────────────────────────────────────────────────

  const detailsModal = useStudentDetails({ getStudentDetails: getStudentDetailsFromHook })

  const editModal = useStudentEdit({
    studentDetails: detailsModal.studentDetails || studentDetailsFromHook,
    updateStudent,
    onSuccess: () => { detailsModal.open(detailsModal.studentDetails?.id) },
  })

  const groupCreation = useGroupCreation({
    selectedYear,
    selectedFiliere,
    selectedNiveau,
    selectedEntryDiploma: _selectedEntryDiploma,
    selectedRedoublant,
    selectedCohort,
    filterOptions,
  })

  React.useEffect(() => {
    setSearchQuery(debouncedSearchQuery)
    setCurrentPage(1)
  }, [debouncedSearchQuery, setSearchQuery, setCurrentPage])

  React.useEffect(() => {
    const checkExistingGroups = async () => {
      if (
        selectedYear    !== 'all' &&
        selectedFiliere !== 'all' &&
        selectedNiveau  !== 'all' &&
        selectedCohort  !== 'all'
      ) {
        try {
          const academicYearId = parseInt(selectedYear, 10)
          const departmentId   = parseInt(selectedFiliere, 10)
          if (!isNaN(academicYearId) && !isNaN(departmentId)) {
            const response = await InscriptionService.getClassGroups(
              academicYearId, departmentId, selectedNiveau, selectedCohort
            )
            setHasExistingGroups(response.data && response.data.length > 0)
          }
        } catch {
          setHasExistingGroups(false)
        }
      } else {
        setHasExistingGroups(false)
      }
    }
    checkExistingGroups()
  }, [selectedYear, selectedFiliere, selectedNiveau, selectedCohort])

  const handleFilterChange = useCallback(
    (name: string, option: { value: string } | null) => {
      const value = option ? option.value : 'all'
      if (name === 'year')       setSelectedYear(value)
      if (name === 'filiere')    setSelectedFiliere(value)
      if (name === 'redoublant') setSelectedRedoublant(value)
      if (name === 'niveau')     setSelectedNiveau(value)
      if (name === 'cohort')     setSelectedCohort(value)
      setCurrentPage(1)
    },
    [setSelectedYear, setSelectedFiliere, setSelectedRedoublant, setSelectedNiveau, setSelectedCohort, setCurrentPage]
  )

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => { setLocalSearchQuery(e.target.value) },
    []
  )

  const handleRowClick = useCallback(
    (studentId: number) => { detailsModal.open(studentId) },
    [detailsModal]
  )

  const handleOpenEditFromDetails = useCallback(() => {
    if (detailsModal.studentDetails) {
      detailsModal.close()
      editModal.initializeForm(detailsModal.studentDetails)
    }
  }, [detailsModal, editModal])

  const handleCreateGroups = useCallback(async () => {
    await groupCreation.initializeGroups()
  }, [groupCreation])

  const handleCreateDefaultGroup = useCallback(async () => {
    // || selectedCohort === 'all'
    if (selectedYear === 'all' || selectedFiliere === 'all' || selectedNiveau === 'all' ) {
      Swal.fire({
        icon: 'warning', title: 'Sélection requise',
        text: 'Veuillez sélectionner une année académique, une filière, un niveau et une cohorte.',
      })
      return
    }
    try {
      const result = await Swal.fire({
        title: 'Créer un groupe unique ?',
        text: 'Tous les étudiants de cette cohorte seront placés dans un groupe unique "A".',
        icon: 'question', showCancelButton: true,
        confirmButtonText: 'Oui, créer', cancelButtonText: 'Annuler',
      })
      if (result.isConfirmed) {
        const response = await InscriptionService.createDefaultClassGroup(
          parseInt(selectedYear), parseInt(selectedFiliere), selectedNiveau, selectedCohort
        )
        if (response.success) {
          await Swal.fire({
            icon: 'success', title: 'Groupe créé',
            text: `Groupe unique créé avec ${response.data.students_count} étudiant(s)`,
          })
          window.location.reload()
        }
      }
    } catch (error: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: error?.message || 'Impossible de créer le groupe' })
    }
  }, [selectedYear, selectedFiliere, selectedNiveau, selectedCohort])

  const handleCancelGroupCreation = useCallback(async () => {
    await groupCreation.cancelGroupCreation()
  }, [groupCreation])

  const handleExport = useCallback(
    async (type: 'fiche-presence' | 'fiche-emargement' | 'liste-pdf' | 'liste-excel') => {
      if (selectedYear === 'all' || selectedFiliere === 'all' || selectedNiveau === 'all') {
        Swal.fire({
          icon: 'warning', title: 'Sélection requise',
          text: "Veuillez sélectionner une année académique, une filière et un niveau avant d'exporter.",
        })
        return
      }
      try {
        const academicYearId = parseInt(selectedYear, 10)
        const departmentId   = parseInt(selectedFiliere, 10)
        if (isNaN(academicYearId) || isNaN(departmentId)) throw new Error('Identifiants invalides')

        const cohortForExport = selectedCohort === 'all' ? 'all' : selectedCohort

        // Pour fiche-présence/émargement : sélection du groupe optionnelle
        let selectedGroupe: string | undefined
        if (type === 'fiche-presence' || type === 'fiche-emargement') {
          const groupsResponse = await InscriptionService.getClassGroups(
            academicYearId, departmentId, selectedNiveau,
            cohortForExport !== 'all' ? cohortForExport : undefined
          )
          const groups = groupsResponse.data || []
          if (groups.length > 0) {
            const options: any = { all: 'Tous les groupes' }
            groups.forEach((g: any) => { options[g.group_name || g.name] = `Groupe ${g.group_name || g.name}` })
            const res = await Swal.fire({
              title: 'Sélectionner un groupe', input: 'select', inputOptions: options,
              inputPlaceholder: 'Choisir un groupe', showCancelButton: true,
              confirmButtonText: 'Exporter', cancelButtonText: 'Annuler',
            })
            if (!res.isConfirmed) return
            selectedGroupe = res.value !== 'all' ? res.value : undefined
          }
        }

        const blobUrl = await InscriptionService.exportList(
          type, selectedYear, selectedFiliere, selectedNiveau, cohortForExport, selectedGroupe
        )
        const yearObj    = filterOptions.years.find((y: any) => (typeof y === 'object' && String(y.id) === selectedYear) || String(y) === selectedYear)
        const filiereObj = filterOptions.filieres.find((f: any) => (typeof f === 'object' && String(f.id) === selectedFiliere) || String(f) === selectedFiliere)
        const yearLabel    = yearObj && typeof yearObj === 'object' ? yearObj.libelle || (yearObj as any).academic_year || selectedYear : selectedYear
        const filiereLabel = filiereObj && typeof filiereObj === 'object' ? filiereObj.name || filiereObj.title || filiereObj.libelle || selectedFiliere : selectedFiliere
        const cohortLabel  = cohortForExport === 'all' ? 'ToutesCohortes' : `Cohorte${cohortForExport}`
        const ext          = type === 'liste-excel' ? 'xlsx' : 'pdf'

        const link    = document.createElement('a')
        link.href     = blobUrl
        link.download = `${type}-${yearLabel}-${filiereLabel}-Niveau${selectedNiveau}-${cohortLabel}${selectedGroupe ? `-Groupe${selectedGroupe}` : ''}.${ext}`
        link.click()
        window.URL.revokeObjectURL(blobUrl)
        Swal.fire({ icon: 'success', title: 'Succès', text: 'Téléchargement réussi.' })
      } catch {
        Swal.fire({ icon: 'error', title: 'Erreur', text: 'Échec du téléchargement.' })
      }
    },
    [selectedYear, selectedFiliere, selectedNiveau, selectedCohort, filterOptions]
  )

  const handleCapHistory = async () => {
    setCapExporting(true)
    try {
      const url  = await InscriptionService.exportCapHistory()
      const link = document.createElement('a')
      link.href = url
      link.download = 'liste_etudiants_cap_depuis_2023.pdf'
      link.click()
      window.URL.revokeObjectURL(url)
    } catch {
      Swal.fire({ icon: 'error', title: 'Erreur', text: 'Impossible de télécharger la liste des étudiants. Veuillez réessayer.' })
    } finally {
      setCapExporting(false)
    }
  }

  // Plein écran au premier chargement seulement : une recherche ne vide plus la page.
  if (!loadedOnce) {
    return <LoadingSpinner message="Chargement de la liste des étudiants..." fullPage />
  }

  return (
    <>
      <style>{progressCss}</style>
      <CCard className="mb-4 shadow-sm">
        <CCardHeader className="d-flex justify-content-between align-items-center">
          <span className="fw-bold">Liste des Étudiants</span>
          <div>
            <CButton
              color="success"
              variant="outline"
              size="sm"
              className="me-2"
              onClick={() => setShowWhatsAppModal(true)}
            >
              Envoyer un message
            </CButton>
            {!hasExistingGroups && (
              <>
                <CButton color="info" variant="outline" size="sm" className="me-2"
                  onClick={handleCreateDefaultGroup}>Groupe unique</CButton>
                <CButton color="success" variant="outline" size="sm" className="me-2"
                  onClick={handleCreateGroups}>Créer des groupes</CButton>
              </>
            )}
            <CButton color="success" variant="outline" size="sm" className="me-2" disabled={capExporting}
              title="Télécharger les étudiants de première et deuxième année depuis 2023, par année et filière"
              onClick={handleCapHistory}>{capExporting ? 'Génération du PDF...' : 'Télécharger tous (PDF)'}
            </CButton>
            <CButton color="danger" variant="outline" size="sm" className="me-2"
              onClick={() => handleExport('liste-pdf')}>
              Exporter PDF
            </CButton>
            <CButton color="success" variant="outline" size="sm" className="me-2"
              onClick={() => handleExport('liste-excel')}>
              Exporter Excel
            </CButton>
            <CButton color="primary" variant="outline" size="sm" className="me-2"
              onClick={() => handleExport('fiche-presence')}>Fiche de présence</CButton>
            <CButton color="primary" variant="outline" size="sm" className="me-2"
              onClick={() => handleExport('fiche-emargement')}>Fiche d'émargement</CButton>
            <CButton
              color="warning"
              size="sm"
              onClick={() => openAdvanceModal()}
              title="Faire passer des étudiants en année supérieure"
            >
              Passage année sup.
            </CButton>
          </div>
        </CCardHeader>

        <CCardBody>
          {error && <CAlert color="danger">{error}</CAlert>}
          <StudentsFilter
            filterOptions={filterOptions}
            selectedYear={selectedYear}
            selectedFiliere={selectedFiliere}
            selectedNiveau={selectedNiveau}
            selectedCohort={selectedCohort}
            selectedRedoublant={selectedRedoublant}
            searchQuery={localSearchQuery}
            onFilterChange={handleFilterChange}
            onSearchChange={handleSearchChange}
            showSearch={true}
            showNiveau={true}
            showCohort={true}
            showRedoublant={true}
          />

          {/* ✅ Passe les 3 nouvelles props pour la fonctionnalité Responsable */}
          {/* Recherche en cours : barre animée et message, la liste reste en place */}
          <div className="sl-progress" aria-hidden={!loading} style={{ visibility: loading ? 'visible' : 'hidden' }}>
            <span />
          </div>
          <div className="sl-status" role="status" aria-live="polite">
            {loading ? <><CSpinner size="sm" color="primary" className="me-2" />Mise à jour de la liste…</> : '\u00A0'}
          </div>
          <div style={{ opacity: loading ? 0.45 : 1, transition: 'opacity .15s', pointerEvents: loading ? 'none' : undefined }} aria-busy={loading}>
            <StudentTable
              students={students}
              loading={false}
              onRowClick={handleRowClick}
              onAssignResponsible={handleAssignResponsible}
              groupResponsibleMap={groupResponsibleMap}
              assigningId={assigningId}
              onTransferYear={(s: any) => setTransferYearStudent(s)}
            />
          </div>

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </CCardBody>
      </CCard>

      <StudentDetailsModal
        visible={detailsModal.isOpen}
        student={detailsModal.studentDetails}
        loading={detailsModal.loading}
        onClose={detailsModal.close}
        onEdit={handleOpenEditFromDetails}
      />
      <StudentEditModal
        visible={editModal.isOpen}
        formData={editModal.formData}
        loading={editModal.loading}
        onClose={editModal.close}
        onSubmit={editModal.handleSubmit}
        onChange={editModal.handleChange}
      />
      <GroupCreationModal
        visible={groupCreation.allStudentsForGrouping.length > 0}
        groups={groupCreation.groups}
        currentGroupIndex={groupCreation.currentGroupIndex}
        selectedStudents={groupCreation.selectedStudents}
        allStudentsForGrouping={groupCreation.allStudentsForGrouping}
        loading={groupCreation.loading}
        onClose={handleCancelGroupCreation}
        onSelectStudent={groupCreation.selectStudent}
        onSelectAll={groupCreation.selectAll}
        onDeselectAll={groupCreation.deselectAll}
        onSelectFirst={groupCreation.selectFirst}
        onSelectLast={groupCreation.selectLast}
        onSelectOneInTwo={groupCreation.selectOneInTwo}
        onValidateGroup={groupCreation.validateGroup}
      />
      <WhatsAppBroadcastModal
        visible={showWhatsAppModal}
        onClose={() => setShowWhatsAppModal(false)}
      />

      {/* ── Modal changer d'année académique ───────────────────────────── */}
      {transferYearStudent && (
        <TransferAcademicYearModal
          visible={!!transferYearStudent}
          onClose={() => setTransferYearStudent(null)}
          student={transferYearStudent}
          onTransfer={async (studentId: number, toAcademicYearId: number, reason: string) => {
            try {
              await InscriptionService.transferAcademicYear(studentId, toAcademicYearId, reason)
              setTransferYearStudent(null)
              Swal.fire({ icon: 'success', title: 'Année mise à jour', timer: 2000, showConfirmButton: false })
            } catch (e: any) {
              Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message || 'Impossible de changer l\'année.' })
            }
          }}
        />
      )}

      {/* ── Modal passage en année supérieure ──────────────────────────── */}
      {showAdvanceModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1055,
          background: 'rgba(0,0,0,0.5)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', padding: 16,
        }}>
          <div style={{
            background: '#fff', borderRadius: 12, width: '100%', maxWidth: 640,
            maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,.2)',
          }}>
            {/* En-tête */}
            <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #e9ecef', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h5 style={{ margin: 0, fontWeight: 700 }}>Passage en année supérieure</h5>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6c757d' }}>
                  Sélectionnez les étudiants et l'année/filière/niveau cibles.
                </p>
              </div>
              <button type="button" onClick={() => { setShowAdvanceModal(false); clearSelection() }}
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6c757d' }}>✕</button>
            </div>

            {/* Corps */}
            <div style={{ padding: '20px 24px' }}>
              {/* Destination */}
              <div style={{ marginBottom: 20 }}>
                <p style={{ fontWeight: 600, marginBottom: 12, fontSize: 14 }}>Destination</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                  {/* Année cible */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>
                      Année académique *
                  {/* Année cible */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>
                      Année académique *
                    </label>
                    <Select
                      options={(filterOptions.years || []).map((y: any) => ({
                        value: String(typeof y === 'object' ? y.id : y),
                        label: typeof y === 'object' ? (y.libelle || y.academic_year) : y,
                      }))}
                      value={advanceTargetYear ? { value: advanceTargetYear, label: (filterOptions.years || []).map((y: any) => ({ value: String(typeof y === 'object' ? y.id : y), label: typeof y === 'object' ? (y.libelle || y.academic_year) : y })).find(o => o.value === advanceTargetYear)?.label || advanceTargetYear } : null}
                      onChange={(opt: any) => setAdvanceTargetYear(opt?.value || '')}
                      placeholder="Choisir..."
                      isClearable
                      styles={{ control: (b: any) => ({ ...b, minHeight: 38, fontSize: 13 }) }}
                    />
                  </div>
                  {/* Filière cible */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>
                      Filière *
                    </label>
                    <Select
                      options={(filterOptions.filieres || []).map((f: any) => ({
                        value: String(typeof f === 'object' ? f.id : f),
                        label: typeof f === 'object' ? (f.name || f.title || f.libelle) : f,
                      }))}
                      value={advanceTargetDept ? { value: advanceTargetDept, label: (filterOptions.filieres || []).map((f: any) => ({ value: String(typeof f === 'object' ? f.id : f), label: typeof f === 'object' ? (f.name || f.title || f.libelle) : f })).find(o => o.value === advanceTargetDept)?.label || advanceTargetDept } : null}
                      onChange={(opt: any) => setAdvanceTargetDept(opt?.value || '')}
                      placeholder="Choisir..."
                      isClearable
                      styles={{ control: (b: any) => ({ ...b, minHeight: 38, fontSize: 13 }) }}
                    />
                  </div>
                  {/* Niveau cible */}
                  <div>
                    <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>
                      Niveau *
                    </label>
                    <Select
                      options={(filterOptions.niveaux || []).map((n: any) => ({
                        value: typeof n === 'object' ? n.value : n,
                        label: typeof n === 'object' ? (n.label || n.value) : n,
                      }))}
                      value={advanceTargetLevel ? { value: advanceTargetLevel, label: (filterOptions.niveaux || []).map((n: any) => ({ value: typeof n === 'object' ? n.value : n, label: typeof n === 'object' ? (n.label || n.value) : n })).find(o => o.value === advanceTargetLevel)?.label || advanceTargetLevel } : null}
                      onChange={(opt: any) => setAdvanceTargetLevel(opt?.value || '')}
                      placeholder="Choisir..."
                      isClearable
                      styles={{ control: (b: any) => ({ ...b, minHeight: 38, fontSize: 13 }) }}
                    />
                  </div>
                </div>
                {/* Motif */}
                <div style={{ marginTop: 12 }}>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>
                    Motif (optionnel)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex : Passage automatique session normale 2026"
                    value={advanceReason}
                    onChange={e => setAdvanceReason(e.target.value)}
                    style={{ width: '100%', height: 38, borderRadius: 6, border: '1px solid #ced4da', padding: '0 12px', fontSize: 13 }}
                  />
                </div>
              </div>

              {/* Sélection des étudiants */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <p style={{ fontWeight: 600, margin: 0, fontSize: 14 }}>
                    Étudiants ({selectedStudentIds.length}/{allFilteredStudents.length} sélectionné(s))
                    {loadingAllStudents && <span style={{ fontSize: 12, color: '#6c757d', marginLeft: 8 }}>Chargement...</span>}
                  </p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" onClick={selectAllStudents} disabled={loadingAllStudents}
                      style={{ fontSize: 12, padding: '4px 10px', borderRadius: 6, border: '1px solid #0d6efd', background: '#e7f1ff', color: '#0d6efd', cursor: 'pointer', fontWeight: 600 }}>
                      Tout sélectionner
                    </button>
                    <button type="button" onClick={clearSelection}
                      style={{ fontSize: 12, padding: '4px 10px', borderRadius: 6, border: '1px solid #6c757d', background: '#f8f9fa', color: '#6c757d', cursor: 'pointer', fontWeight: 600 }}>
                      Tout effacer
                    </button>
                  </div>
                </div>

                <div style={{ maxHeight: 280, overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: 8 }}>
                  {loadingAllStudents ? (
                    <div style={{ textAlign: 'center', padding: '32px 0', color: '#6c757d', fontSize: 13 }}>
                      <CSpinner size="sm" className="me-2" />Chargement de tous les étudiants filtrés…
                    </div>
                  ) : allFilteredStudents.length === 0 ? (
                    <p style={{ textAlign: 'center', color: '#6c757d', padding: '24px 0', fontSize: 13 }}>
                      Aucun étudiant. Appliquez des filtres sur la liste principale.
                    </p>
                  ) : allFilteredStudents.map((s: any) => {
                    const isSelected = selectedStudentIds.includes(s.id)
                    return (
                      <label key={s.id} style={{
                        display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
                        borderBottom: '1px solid #f1f3f5', cursor: 'pointer',
                        background: isSelected ? '#e7f1ff' : 'transparent',
                        transition: 'background .1s',
                      }}>
                        <input type="checkbox" checked={isSelected}
                          onChange={() => toggleSelectStudent(s.id)}
                          style={{ width: 16, height: 16, cursor: 'pointer' }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ margin: 0, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {s.nomPrenoms}
                          </p>
                          <p style={{ margin: 0, fontSize: 11, color: '#6c757d' }}>
                            {s.matricule ?? 'N/A'} · {s.filiere} · Niv. {s.niveau} · {s.annee}
                          </p>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Pied */}
            <div style={{ padding: '16px 24px', borderTop: '1px solid #e9ecef', display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" onClick={() => { setShowAdvanceModal(false); clearSelection() }} disabled={advancing}
                style={{ padding: '8px 20px', borderRadius: 8, border: '1px solid #ced4da', background: '#f8f9fa', cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>
                Annuler
              </button>
              <button type="button" onClick={handleBulkAdvance} disabled={advancing || selectedStudentIds.length === 0}
                style={{
                  padding: '8px 24px', borderRadius: 8, border: 'none',
                  background: advancing || selectedStudentIds.length === 0 ? '#ccc' : '#0d6efd',
                  color: '#fff', cursor: advancing || selectedStudentIds.length === 0 ? 'not-allowed' : 'pointer',
                  fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8,
                }}>
                {advancing && <CSpinner size="sm" />}
                {advancing ? 'En cours...' : `Faire passer (${selectedStudentIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

const progressCss = `
  .sl-progress { height: 3px; border-radius: 3px; background: #e0f2f1; overflow: hidden; margin-bottom: 4px; }
  .sl-progress span { display: block; height: 100%; width: 35%; background: #0f766e; border-radius: 3px; animation: sl-move 1s ease-in-out infinite; }
  .sl-status { min-height: 22px; font-size: .875rem; color: #0f766e; font-weight: 600; display: flex; align-items: center; margin-bottom: 6px; }
  @keyframes sl-move { 0% { transform: translateX(-100%); } 100% { transform: translateX(300%); } }
  @media (prefers-reduced-motion: reduce) { .sl-progress span { animation: none; width: 100%; opacity: .6; } }
`

export default StudentsList