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
    selectedYear,       setSelectedYear,
    selectedFiliere,    setSelectedFiliere,
    selectedEntryDiploma: _selectedEntryDiploma,
    selectedRedoublant, setSelectedRedoublant,
    selectedNiveau,     setSelectedNiveau,
    selectedCohort,     setSelectedCohort,
    searchQuery,        setSearchQuery,
    currentPage,        setCurrentPage,
    totalPages,
    studentDetails: studentDetailsFromHook,
    getStudentDetails: getStudentDetailsFromHook,
    updateStudent,
    loading, loadedOnce, error,
  } = useStudentsListData()

  const [localSearchQuery, setLocalSearchQuery] = useState(searchQuery)
  const [hasExistingGroups, setHasExistingGroups] = useState(false)
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false)
  const [capExporting, setCapExporting] = useState(false)
  const debouncedSearchQuery = useDebounce(localSearchQuery, 300)

  // ── Passage en année supérieure ─────────────────────────────────────────
  const [showAdvanceModal, setShowAdvanceModal]   = useState(false)
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([])
  const [advanceTargetYear,  setAdvanceTargetYear]  = useState('')
  const [advanceTargetDept,  setAdvanceTargetDept]  = useState('')
  const [advanceTargetLevel, setAdvanceTargetLevel] = useState('')
  const [advanceReason,      setAdvanceReason]      = useState('')
  const [advancing,          setAdvancing]          = useState(false)
  const [allFilteredStudents, setAllFilteredStudents] = useState<any[]>([])
  const [loadingAllStudents,  setLoadingAllStudents]  = useState(false)

  // ── Changer d'année ─────────────────────────────────────────────────────
  const [transferYearStudent, setTransferYearStudent] = useState<any | null>(null)

  // ── Changer d'année en masse ─────────────────────────────────────────────
  const [bulkTransferYear, setBulkTransferYear]   = useState('')
  const [bulkTransferReason, setBulkTransferReason] = useState('')
  const [bulkTransferring, setBulkTransferring]   = useState(false)

  // ── Responsable ─────────────────────────────────────────────────────────
  const [groupResponsibleMap, setGroupResponsibleMap] = useState<Record<string, number>>({})
  const [assigningId, setAssigningId] = useState<number | null>(null)

  const buildGroupResponsibleMap = useCallback((studentList: typeof students) => {
    const map: Record<string, number> = {}
    studentList?.forEach((s: any) => {
      if ((s.isClassResponsible === true || s.role_id === 9) && s.classGroupName) {
        map[s.classGroupName] = s.personal_information_id ?? s.id
      }
    })
    setGroupResponsibleMap(map)
  }, [])

  React.useEffect(() => { buildGroupResponsibleMap(students) }, [students, buildGroupResponsibleMap])

  const handleAssignResponsible = useCallback(async (personalInfoId: number, isCurrently: boolean) => {
    const action = isCurrently ? 'retirer' : 'nommer'
    const result = await Swal.fire({
      title: isCurrently ? 'Retirer le responsable ?' : 'Nommer responsable ?',
      text: isCurrently ? 'Cet étudiant ne sera plus responsable de classe.' : 'Cet étudiant deviendra responsable de classe.',
      icon: 'question', showCancelButton: true,
      confirmButtonText: `Oui, ${action}`, cancelButtonText: 'Annuler',
    })
    if (!result.isConfirmed) return
    setAssigningId(personalInfoId)
    try {
      if (isCurrently) await InscriptionService.removeClassResponsible(personalInfoId)
      else await InscriptionService.assignClassResponsible(personalInfoId)
      await Swal.fire({ icon: 'success', title: 'Succès', timer: 1800, showConfirmButton: false,
        text: isCurrently ? 'Rôle retiré.' : 'Étudiant nommé responsable.' })
      window.location.reload()
    } catch (err: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: err?.response?.data?.message || err?.message || `Impossible de ${action}.` })
    } finally { setAssigningId(null) }
  }, [])

  // ── Sélection passage ────────────────────────────────────────────────────
  const toggleSelectStudent = useCallback((id: number) => {
    setSelectedStudentIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }, [])

  const selectAllStudents = useCallback(() => {
    setSelectedStudentIds(allFilteredStudents.map((s: any) => s.id))
  }, [allFilteredStudents])

  const clearSelection = useCallback(() => setSelectedStudentIds([]), [])

  const openAdvanceModal = useCallback(async () => {
    setShowAdvanceModal(true)
    setLoadingAllStudents(true)
    try {
      const res = await InscriptionService.studentsList(
        selectedYear, selectedFiliere, 'all', selectedRedoublant,
        selectedNiveau, 1, searchQuery, 10000, selectedCohort
      )
      setAllFilteredStudents(res.data || [])
    } catch { setAllFilteredStudents(students) }
    finally { setLoadingAllStudents(false) }
  }, [selectedYear, selectedFiliere, selectedRedoublant, selectedNiveau, searchQuery, selectedCohort, students])

  const handleBulkAdvance = useCallback(async () => {    if (!advanceTargetYear || !advanceTargetDept || !advanceTargetLevel) {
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
      setShowAdvanceModal(false); clearSelection()
      setAdvanceTargetYear(''); setAdvanceTargetDept(''); setAdvanceTargetLevel(''); setAdvanceReason('')
      Swal.fire({
        icon: errors.length > 0 ? 'warning' : 'success', title: 'Passage effectué',
        html: `<b>${advanced}</b> étudiant(s) passé(s).<br>${skipped > 0 ? `<b>${skipped}</b> ignoré(s).` : ''}${errors.length > 0 ? `<br><b>${errors.length}</b> erreur(s).` : ''}`,
      })
    } catch (e: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message || 'Impossible d\'effectuer le passage.' })
    } finally { setAdvancing(false) }
  }, [selectedStudentIds, advanceTargetYear, advanceTargetDept, advanceTargetLevel, advanceReason, clearSelection])

  const handleBulkTransferYear = useCallback(async () => {
    if (!bulkTransferYear) {
      Swal.fire({ icon: 'warning', title: 'Année requise', text: 'Sélectionnez l\'année académique cible.' })
      return
    }
    if (selectedStudentIds.length === 0) {
      Swal.fire({ icon: 'warning', title: 'Aucun étudiant', text: 'Sélectionnez au moins un étudiant.' })
      return
    }
    setBulkTransferring(true)
    try {
      const res = await InscriptionService.bulkTransferYear({
        pending_student_ids: selectedStudentIds,
        to_academic_year_id: parseInt(bulkTransferYear),
        reason:              bulkTransferReason || undefined,
      })
      const { transferred, skipped, errors } = res.data
      setShowAdvanceModal(false); clearSelection()
      setBulkTransferYear(''); setBulkTransferReason('')
      Swal.fire({
        icon: errors.length > 0 ? 'warning' : 'success', title: 'Changement d\'année effectué',
        html: `<b>${transferred}</b> dossier(s) transféré(s).<br>${skipped > 0 ? `<b>${skipped}</b> ignoré(s).` : ''}${errors.length > 0 ? `<br><b>${errors.length}</b> erreur(s).` : ''}`,
      })
    } catch (e: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message || 'Impossible de changer l\'année.' })
    } finally { setBulkTransferring(false) }
  }, [selectedStudentIds, bulkTransferYear, bulkTransferReason, clearSelection])

  const detailsModal = useStudentDetails({ getStudentDetails: getStudentDetailsFromHook })
  const editModal = useStudentEdit({
    studentDetails: detailsModal.studentDetails || studentDetailsFromHook,
    updateStudent,
    onSuccess: () => { detailsModal.open(detailsModal.studentDetails?.id) },
  })
  const groupCreation = useGroupCreation({
    selectedYear, selectedFiliere, selectedNiveau,
    selectedEntryDiploma: _selectedEntryDiploma,
    selectedRedoublant, selectedCohort, filterOptions,
  })

  React.useEffect(() => { setSearchQuery(debouncedSearchQuery); setCurrentPage(1) }, [debouncedSearchQuery, setSearchQuery, setCurrentPage])

  React.useEffect(() => {
    const checkGroups = async () => {
      if (selectedYear !== 'all' && selectedFiliere !== 'all' && selectedNiveau !== 'all' && selectedCohort !== 'all') {
        try {
          const r = await InscriptionService.getClassGroups(parseInt(selectedYear), parseInt(selectedFiliere), selectedNiveau, selectedCohort)
          setHasExistingGroups(r.data && r.data.length > 0)
        } catch { setHasExistingGroups(false) }
      } else { setHasExistingGroups(false) }
    }
    checkGroups()
  }, [selectedYear, selectedFiliere, selectedNiveau, selectedCohort])

  const handleFilterChange = useCallback((name: string, option: { value: string } | null) => {
    const value = option ? option.value : 'all'
    if (name === 'year')       setSelectedYear(value)
    if (name === 'filiere')    setSelectedFiliere(value)
    if (name === 'redoublant') setSelectedRedoublant(value)
    if (name === 'niveau')     setSelectedNiveau(value)
    if (name === 'cohort')     setSelectedCohort(value)
    setCurrentPage(1)
  }, [setSelectedYear, setSelectedFiliere, setSelectedRedoublant, setSelectedNiveau, setSelectedCohort, setCurrentPage])

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => { setLocalSearchQuery(e.target.value) }, [])
  const handleRowClick = useCallback((id: number) => { detailsModal.open(id) }, [detailsModal])
  const handleOpenEditFromDetails = useCallback(() => {
    if (detailsModal.studentDetails) { detailsModal.close(); editModal.initializeForm(detailsModal.studentDetails) }
  }, [detailsModal, editModal])

  const handleCreateDefaultGroup = useCallback(async () => {
    if (selectedYear === 'all' || selectedFiliere === 'all' || selectedNiveau === 'all') {
      Swal.fire({ icon: 'warning', title: 'Sélection requise', text: 'Sélectionnez une année, filière et niveau.' })
      return
    }
    const result = await Swal.fire({ title: 'Créer un groupe unique ?', icon: 'question', showCancelButton: true, confirmButtonText: 'Oui, créer', cancelButtonText: 'Annuler' })
    if (!result.isConfirmed) return
    try {
      const r = await InscriptionService.createDefaultClassGroup(parseInt(selectedYear), parseInt(selectedFiliere), selectedNiveau, selectedCohort)
      if (r.success) { await Swal.fire({ icon: 'success', title: 'Groupe créé', text: `${r.data.students_count} étudiant(s)` }); window.location.reload() }
    } catch (e: any) { Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message }) }
  }, [selectedYear, selectedFiliere, selectedNiveau, selectedCohort])

  const handleExport = useCallback(async (type: 'fiche-presence' | 'fiche-emargement' | 'liste-pdf' | 'liste-excel') => {
    if (selectedYear === 'all' || selectedFiliere === 'all' || selectedNiveau === 'all') {
      Swal.fire({ icon: 'warning', title: 'Sélection requise', text: 'Sélectionnez une année, filière et niveau.' })
      return
    }
    try {
      const cohortForExport = selectedCohort === 'all' ? 'all' : selectedCohort
      let selectedGroupe: string | undefined
      if (type === 'fiche-presence' || type === 'fiche-emargement') {
        const gr = await InscriptionService.getClassGroups(parseInt(selectedYear), parseInt(selectedFiliere), selectedNiveau, cohortForExport !== 'all' ? cohortForExport : undefined)
        const groups = gr.data || []
        if (groups.length > 0) {
          const opts: any = { all: 'Tous les groupes' }
          groups.forEach((g: any) => { opts[g.group_name || g.name] = `Groupe ${g.group_name || g.name}` })
          const res = await Swal.fire({ title: 'Groupe', input: 'select', inputOptions: opts, showCancelButton: true, confirmButtonText: 'Exporter' })
          if (!res.isConfirmed) return
          selectedGroupe = res.value !== 'all' ? res.value : undefined
        }
      }
      const blobUrl = await InscriptionService.exportList(type, selectedYear, selectedFiliere, selectedNiveau, cohortForExport, selectedGroupe)
      const ext = type === 'liste-excel' ? 'xlsx' : 'pdf'
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = `${type}-${selectedYear}-${selectedFiliere}-Niveau${selectedNiveau}.${ext}`
      link.click(); window.URL.revokeObjectURL(blobUrl)
      Swal.fire({ icon: 'success', title: 'Succès', text: 'Téléchargement réussi.' })
    } catch { Swal.fire({ icon: 'error', title: 'Erreur', text: 'Échec du téléchargement.' }) }
  }, [selectedYear, selectedFiliere, selectedNiveau, selectedCohort])

  const handleCapHistory = async () => {
    setCapExporting(true)
    try {
      const url = await InscriptionService.exportCapHistory()
      const a = document.createElement('a'); a.href = url; a.download = 'liste_etudiants_cap.pdf'; a.click(); window.URL.revokeObjectURL(url)
    } catch { Swal.fire({ icon: 'error', title: 'Erreur', text: 'Impossible de télécharger.' }) }
    finally { setCapExporting(false) }
  }

  if (!loadedOnce) return <LoadingSpinner message="Chargement de la liste des étudiants..." fullPage />

  // react-select option builders
  const yearOptions = (filterOptions.years || []).map((y: any) => ({ value: String(typeof y === 'object' ? y.id : y), label: typeof y === 'object' ? (y.libelle || y.academic_year) : y }))
  const filiereOptions = (filterOptions.filieres || []).map((f: any) => ({ value: String(typeof f === 'object' ? f.id : f), label: typeof f === 'object' ? (f.name || f.title || f.libelle) : f }))
  const niveauOptions = (filterOptions.niveaux || []).map((n: any) => ({ value: typeof n === 'object' ? n.value : n, label: typeof n === 'object' ? (n.label || n.value) : n }))

  return (
    <>
      <style>{progressCss}</style>
      <CCard className="mb-4 shadow-sm">
        <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <span className="fw-bold">Liste des Étudiants</span>
          <div className="d-flex flex-wrap gap-2">
            <CButton color="success" variant="outline" size="sm" onClick={() => setShowWhatsAppModal(true)}>Envoyer un message</CButton>
            {!hasExistingGroups && (
              <>
                <CButton color="info" variant="outline" size="sm" onClick={handleCreateDefaultGroup}>Groupe unique</CButton>
                <CButton color="success" variant="outline" size="sm" onClick={() => groupCreation.initializeGroups()}>Créer des groupes</CButton>
              </>
            )}
            <CButton color="success" variant="outline" size="sm" disabled={capExporting} onClick={handleCapHistory}>{capExporting ? 'En cours...' : 'Télécharger tous (PDF)'}</CButton>
            <CButton color="danger" variant="outline" size="sm" onClick={() => handleExport('liste-pdf')}>Exporter PDF</CButton>
            <CButton color="success" variant="outline" size="sm" onClick={() => handleExport('liste-excel')}>Exporter Excel</CButton>
            <CButton color="primary" variant="outline" size="sm" onClick={() => handleExport('fiche-presence')}>Fiche de présence</CButton>
            <CButton color="primary" variant="outline" size="sm" onClick={() => handleExport('fiche-emargement')}>Fiche d'émargement</CButton>
            <CButton color="warning" size="sm" onClick={openAdvanceModal}>Passage année sup.</CButton>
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
            showSearch showNiveau showCohort showRedoublant
          />
          <div className="sl-progress" aria-hidden={!loading} style={{ visibility: loading ? 'visible' : 'hidden' }}><span /></div>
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
          <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
        </CCardBody>
      </CCard>

      <StudentDetailsModal visible={detailsModal.isOpen} student={detailsModal.studentDetails} loading={detailsModal.loading} onClose={detailsModal.close} onEdit={handleOpenEditFromDetails} />
      <StudentEditModal visible={editModal.isOpen} formData={editModal.formData} loading={editModal.loading} onClose={editModal.close} onSubmit={editModal.handleSubmit} onChange={editModal.handleChange} />
      <GroupCreationModal
        visible={groupCreation.allStudentsForGrouping.length > 0}
        groups={groupCreation.groups}
        currentGroupIndex={groupCreation.currentGroupIndex}
        selectedStudents={groupCreation.selectedStudents}
        allStudentsForGrouping={groupCreation.allStudentsForGrouping}
        loading={groupCreation.loading}
        onClose={() => groupCreation.cancelGroupCreation()}
        onSelectStudent={groupCreation.selectStudent}
        onSelectAll={groupCreation.selectAll}
        onDeselectAll={groupCreation.deselectAll}
        onSelectFirst={groupCreation.selectFirst}
        onSelectLast={groupCreation.selectLast}
        onSelectOneInTwo={groupCreation.selectOneInTwo}
        onValidateGroup={groupCreation.validateGroup}
      />
      <WhatsAppBroadcastModal visible={showWhatsAppModal} onClose={() => setShowWhatsAppModal(false)} />

      {/* Changer d'année (individuel) */}
      {transferYearStudent && (
        <TransferAcademicYearModal
          visible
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

      {/* Passage en masse */}
      {showAdvanceModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1055, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: 640, maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,.2)' }}>
            {/* En-tête */}
            <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid #e9ecef', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h5 style={{ margin: 0, fontWeight: 700 }}>Passage en année supérieure</h5>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#6c757d' }}>Sélectionnez les étudiants et l'année/filière/niveau cibles.</p>
              </div>
              <button type="button" onClick={() => { setShowAdvanceModal(false); clearSelection() }} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6c757d' }}>✕</button>
            </div>

            {/* Corps */}
            <div style={{ padding: '20px 24px' }}>
              {/* Destination */}
              <p style={{ fontWeight: 600, marginBottom: 12, fontSize: 14 }}>Destination</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>Année académique *</label>
                  <Select options={yearOptions} value={yearOptions.find(o => o.value === advanceTargetYear) || null} onChange={(o: any) => setAdvanceTargetYear(o?.value || '')} placeholder="Choisir..." isClearable styles={{ control: (b: any) => ({ ...b, minHeight: 38, fontSize: 13 }) }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>Filière *</label>
                  <Select options={filiereOptions} value={filiereOptions.find(o => o.value === advanceTargetDept) || null} onChange={(o: any) => setAdvanceTargetDept(o?.value || '')} placeholder="Choisir..." isClearable styles={{ control: (b: any) => ({ ...b, minHeight: 38, fontSize: 13 }) }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>Niveau *</label>
                  <Select options={niveauOptions} value={niveauOptions.find(o => o.value === advanceTargetLevel) || null} onChange={(o: any) => setAdvanceTargetLevel(o?.value || '')} placeholder="Choisir..." isClearable styles={{ control: (b: any) => ({ ...b, minHeight: 38, fontSize: 13 }) }} />
                </div>
              </div>
              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 4 }}>Motif (optionnel)</label>
                <input type="text" placeholder="Ex : Passage automatique session normale 2026" value={advanceReason} onChange={e => setAdvanceReason(e.target.value)} style={{ width: '100%', height: 38, borderRadius: 6, border: '1px solid #ced4da', padding: '0 12px', fontSize: 13 }} />
              </div>

              {/* Sélection étudiants */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <p style={{ fontWeight: 600, margin: 0, fontSize: 14 }}>
                  Étudiants ({selectedStudentIds.length}/{allFilteredStudents.length} sélectionné(s))
                  {loadingAllStudents && <span style={{ fontSize: 12, color: '#6c757d', marginLeft: 8 }}>Chargement...</span>}
                </p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={selectAllStudents} disabled={loadingAllStudents} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 6, border: '1px solid #0d6efd', background: '#e7f1ff', color: '#0d6efd', cursor: 'pointer', fontWeight: 600 }}>Tout sélectionner</button>
                  <button type="button" onClick={clearSelection} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 6, border: '1px solid #6c757d', background: '#f8f9fa', color: '#6c757d', cursor: 'pointer', fontWeight: 600 }}>Tout effacer</button>
                </div>
              </div>

              <div style={{ maxHeight: 280, overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: 8 }}>
                {loadingAllStudents ? (
                  <div style={{ textAlign: 'center', padding: '32px 0', color: '#6c757d', fontSize: 13 }}>
                    <CSpinner size="sm" className="me-2" />Chargement de tous les étudiants filtrés…
                  </div>
                ) : allFilteredStudents.length === 0 ? (
                  <p style={{ textAlign: 'center', color: '#6c757d', padding: '24px 0', fontSize: 13 }}>Aucun étudiant. Appliquez des filtres.</p>
                ) : allFilteredStudents.map((s: any) => (
                  <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderBottom: '1px solid #f1f3f5', cursor: 'pointer', background: selectedStudentIds.includes(s.id) ? '#e7f1ff' : 'transparent' }}>
                    <input type="checkbox" checked={selectedStudentIds.includes(s.id)} onChange={() => toggleSelectStudent(s.id)} style={{ width: 16, height: 16 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ margin: 0, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.nomPrenoms}</p>
                      <p style={{ margin: 0, fontSize: 11, color: '#6c757d' }}>{s.matricule ?? 'N/A'} · {s.filiere} · Niv. {s.niveau} · {s.annee}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Pied — deux actions */}
            <div style={{ padding: '16px 24px', borderTop: '1px solid #e9ecef', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Changer d'année en masse */}
              <div style={{ background: '#f8f9fa', borderRadius: 8, padding: '12px 14px' }}>
                <p style={{ fontWeight: 700, fontSize: 13, margin: '0 0 8px', color: '#495057' }}>↷ Changer d'année académique ({selectedStudentIds.length} sélectionné(s))</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <div style={{ flex: 1, minWidth: 160 }}>
                    <Select
                      options={yearOptions}
                      value={yearOptions.find(o => o.value === bulkTransferYear) || null}
                      onChange={(o: any) => setBulkTransferYear(o?.value || '')}
                      placeholder="Année cible..."
                      isClearable
                      styles={{ control: (b: any) => ({ ...b, minHeight: 34, fontSize: 13 }) }}
                    />
                  </div>
                  <input type="text" placeholder="Motif (optionnel)" value={bulkTransferReason} onChange={e => setBulkTransferReason(e.target.value)}
                    style={{ flex: 1, minWidth: 160, height: 34, borderRadius: 6, border: '1px solid #ced4da', padding: '0 10px', fontSize: 13 }} />
                  <button type="button" onClick={handleBulkTransferYear} disabled={bulkTransferring || selectedStudentIds.length === 0 || !bulkTransferYear}
                    style={{ padding: '7px 16px', borderRadius: 8, border: 'none', background: bulkTransferring || selectedStudentIds.length === 0 || !bulkTransferYear ? '#ccc' : '#6c757d', color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                    {bulkTransferring && <CSpinner size="sm" />}
                    {bulkTransferring ? 'En cours...' : 'Changer l\'année'}
                  </button>
                </div>
              </div>

              {/* Passage en année supérieure */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" onClick={() => { setShowAdvanceModal(false); clearSelection() }} disabled={advancing || bulkTransferring}
                  style={{ padding: '8px 20px', borderRadius: 8, border: '1px solid #ced4da', background: '#f8f9fa', cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>Annuler</button>
                <button type="button" onClick={handleBulkAdvance} disabled={advancing || selectedStudentIds.length === 0}
                  style={{ padding: '8px 24px', borderRadius: 8, border: 'none', background: advancing || selectedStudentIds.length === 0 ? '#ccc' : '#0d6efd', color: '#fff', cursor: advancing || selectedStudentIds.length === 0 ? 'not-allowed' : 'pointer', fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {advancing && <CSpinner size="sm" />}
                  {advancing ? 'En cours...' : `Faire passer (${selectedStudentIds.length})`}
                </button>
              </div>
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
