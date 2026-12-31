import React, { useState, useCallback } from 'react'
import { CButton, CCard, CCardHeader, CCardBody, CAlert, CSpinner } from '@coreui/react'
import Select from 'react-select'
import {
  StudentsFilter, StudentTable, StudentDetailsModal,
  StudentEditModal, GroupCreationModal, WhatsAppBroadcastModal,
} from '../../../components/inscription'
import TransferAcademicYearModal from '../../../components/inscription/TransferAcademicYearModal'
import { LoadingSpinner, Pagination } from '../../../components/common'
import { useDebounce } from '../../../hooks/common'
import { useStudentsListData, useStudentDetails, useStudentEdit, useGroupCreation } from '../../../hooks/inscription'
import InscriptionService from '../../../services/inscription.service'
import Swal from 'sweetalert2'

const StudentsList = () => {
  const {
    students, filterOptions,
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

  const [localSearchQuery, setLocalSearchQuery]   = useState(searchQuery)
  const [hasExistingGroups, setHasExistingGroups] = useState(false)
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false)
  const [capExporting, setCapExporting]           = useState(false)
  const debouncedSearchQuery = useDebounce(localSearchQuery, 300)

  // ── Modal passage / changement d'année ──────────────────────────────────
  const [showAdvanceModal, setShowAdvanceModal]     = useState(false)
  const [allFilteredStudents, setAllFilteredStudents] = useState<any[]>([])
  const [loadingAllStudents, setLoadingAllStudents] = useState(false)
  const [selectedStudentIds, setSelectedStudentIds] = useState<number[]>([])

  // Passage en année sup
  const [advanceTargetYear,  setAdvanceTargetYear]  = useState('')
  const [advanceTargetDept,  setAdvanceTargetDept]  = useState('')
  const [advanceTargetLevel, setAdvanceTargetLevel] = useState('')
  const [advanceReason,      setAdvanceReason]      = useState('')
  const [advancing,          setAdvancing]          = useState(false)

  // Changer d'année en masse
  const [bulkTransferYear,   setBulkTransferYear]   = useState('')
  const [bulkTransferReason, setBulkTransferReason] = useState('')
  const [bulkTransferring,   setBulkTransferring]   = useState(false)

  // Annuler passage
  const [undoTargetYear, setUndoTargetYear] = useState('')
  const [undoing,        setUndoing]        = useState(false)

  // Changer d'année individuel
  const [transferYearStudent, setTransferYearStudent] = useState<any | null>(null)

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
      text: isCurrently ? 'Cet etudiant ne sera plus responsable.' : 'Cet etudiant deviendra responsable de classe.',
      icon: 'question', showCancelButton: true,
      confirmButtonText: `Oui, ${action}`, cancelButtonText: 'Annuler',
    })
    if (!result.isConfirmed) return
    setAssigningId(personalInfoId)
    try {
      if (isCurrently) await InscriptionService.removeClassResponsible(personalInfoId)
      else await InscriptionService.assignClassResponsible(personalInfoId)
      await Swal.fire({ icon: 'success', title: 'Succes', timer: 1800, showConfirmButton: false })
      window.location.reload()
    } catch (err: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: err?.message || `Impossible de ${action}.` })
    } finally { setAssigningId(null) }
  }, [])

  // ── Selection ────────────────────────────────────────────────────────────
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

  // ── Passage en annee superieure ──────────────────────────────────────────
  const handleBulkAdvance = useCallback(async () => {
    if (!advanceTargetYear || !advanceTargetDept || !advanceTargetLevel) {
      Swal.fire({ icon: 'warning', title: 'Champs requis', text: 'Selectionnez l\'annee, la filiere et le niveau cibles.' })
      return
    }
    if (!selectedStudentIds.length) {
      Swal.fire({ icon: 'warning', title: 'Aucun etudiant', text: 'Selectionnez au moins un etudiant.' })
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
        icon: errors.length ? 'warning' : 'success', title: 'Passage effectue',
        html: `<b>${advanced}</b> etudiant(s) passe(s).<br>${skipped ? `<b>${skipped}</b> ignore(s).` : ''}${errors.length ? `<br><b>${errors.length}</b> erreur(s).` : ''}`,
      })
    } catch (e: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message })
    } finally { setAdvancing(false) }
  }, [selectedStudentIds, advanceTargetYear, advanceTargetDept, advanceTargetLevel, advanceReason, clearSelection])

  // ── Changer d'annee en masse ──────────────────────────────────────────────
  const handleBulkTransferYear = useCallback(async () => {
    if (!bulkTransferYear) {
      Swal.fire({ icon: 'warning', title: 'Annee requise', text: 'Selectionnez l\'annee academique cible.' })
      return
    }
    if (!selectedStudentIds.length) {
      Swal.fire({ icon: 'warning', title: 'Aucun etudiant', text: 'Selectionnez au moins un etudiant.' })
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
        icon: errors.length ? 'warning' : 'success', title: 'Changement d\'annee effectue',
        html: `<b>${transferred}</b> dossier(s) transfere(s).<br>${skipped ? `<b>${skipped}</b> ignore(s).` : ''}${errors.length ? `<br><b>${errors.length}</b> erreur(s).` : ''}`,
      })
    } catch (e: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message })
    } finally { setBulkTransferring(false) }
  }, [selectedStudentIds, bulkTransferYear, bulkTransferReason, clearSelection])

  // ── Annuler passage ───────────────────────────────────────────────────────
  const handleUndoAdvance = useCallback(async () => {
    if (!undoTargetYear) {
      Swal.fire({ icon: 'warning', title: 'Annee requise', text: 'Selectionnez l\'annee dans laquelle le passage a ete fait.' })
      return
    }
    if (!selectedStudentIds.length) {
      Swal.fire({ icon: 'warning', title: 'Aucun etudiant', text: 'Selectionnez les etudiants dont le passage est a annuler.' })
      return
    }
    const confirm = await Swal.fire({
      icon: 'warning', title: 'Annuler le passage ?',
      html: `Annuler le passage de <b>${selectedStudentIds.length}</b> etudiant(s).`,
      showCancelButton: true, confirmButtonText: 'Oui, annuler', cancelButtonText: 'Non',
      confirmButtonColor: '#dc3545',
    })
    if (!confirm.isConfirmed) return
    setUndoing(true)
    try {
      const res = await InscriptionService.bulkAdvanceUndo({
        pending_student_ids:     selectedStudentIds,
        target_academic_year_id: parseInt(undoTargetYear),
      })
      const { undone, skipped, errors } = res.data
      setShowAdvanceModal(false); clearSelection(); setUndoTargetYear('')
      Swal.fire({
        icon: errors.length ? 'warning' : 'success', title: 'Annulation effectuee',
        html: `<b>${undone}</b> passage(s) annule(s).<br>${skipped ? `<b>${skipped}</b> ignore(s).` : ''}${errors.length ? `<br><b>${errors.length}</b> erreur(s).` : ''}`,
      })
    } catch (e: any) {
      Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message })
    } finally { setUndoing(false) }
  }, [selectedStudentIds, undoTargetYear, clearSelection])

  const detailsModal  = useStudentDetails({ getStudentDetails: getStudentDetailsFromHook })
  const editModal     = useStudentEdit({ studentDetails: detailsModal.studentDetails || studentDetailsFromHook, updateStudent, onSuccess: () => { detailsModal.open(detailsModal.studentDetails?.id) } })
  const groupCreation = useGroupCreation({ selectedYear, selectedFiliere, selectedNiveau, selectedEntryDiploma: _selectedEntryDiploma, selectedRedoublant, selectedCohort, filterOptions })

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

  const handleSearchChange  = useCallback((e: React.ChangeEvent<HTMLInputElement>) => { setLocalSearchQuery(e.target.value) }, [])
  const handleRowClick      = useCallback((id: number) => { detailsModal.open(id) }, [detailsModal])
  const handleOpenEdit      = useCallback(() => { if (detailsModal.studentDetails) { detailsModal.close(); editModal.initializeForm(detailsModal.studentDetails) } }, [detailsModal, editModal])

  const handleCreateDefaultGroup = useCallback(async () => {
    if (selectedYear === 'all' || selectedFiliere === 'all' || selectedNiveau === 'all') {
      Swal.fire({ icon: 'warning', title: 'Selection requise', text: 'Selectionnez une annee, filiere et niveau.' }); return
    }
    const result = await Swal.fire({ title: 'Creer un groupe unique ?', icon: 'question', showCancelButton: true, confirmButtonText: 'Oui', cancelButtonText: 'Annuler' })
    if (!result.isConfirmed) return
    try {
      const r = await InscriptionService.createDefaultClassGroup(parseInt(selectedYear), parseInt(selectedFiliere), selectedNiveau, selectedCohort)
      if (r.success) { await Swal.fire({ icon: 'success', title: 'Groupe cree', text: `${r.data.students_count} etudiant(s)` }); window.location.reload() }
    } catch (e: any) { Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message }) }
  }, [selectedYear, selectedFiliere, selectedNiveau, selectedCohort])

  const handleExport = useCallback(async (type: 'fiche-presence' | 'fiche-emargement' | 'liste-pdf' | 'liste-excel') => {
    if (selectedYear === 'all' || selectedFiliere === 'all' || selectedNiveau === 'all') {
      Swal.fire({ icon: 'warning', title: 'Selection requise', text: 'Selectionnez une annee, filiere et niveau.' }); return
    }
    try {
      const cohort = selectedCohort === 'all' ? 'all' : selectedCohort
      let groupe: string | undefined
      if (type === 'fiche-presence' || type === 'fiche-emargement') {
        const gr = await InscriptionService.getClassGroups(parseInt(selectedYear), parseInt(selectedFiliere), selectedNiveau, cohort !== 'all' ? cohort : undefined)
        const groups = gr.data || []
        if (groups.length > 0) {
          const opts: any = { all: 'Tous les groupes' }
          groups.forEach((g: any) => { opts[g.group_name || g.name] = `Groupe ${g.group_name || g.name}` })
          const res = await Swal.fire({ title: 'Groupe', input: 'select', inputOptions: opts, showCancelButton: true, confirmButtonText: 'Exporter' })
          if (!res.isConfirmed) return
          groupe = res.value !== 'all' ? res.value : undefined
        }
      }
      const blobUrl = await InscriptionService.exportList(type, selectedYear, selectedFiliere, selectedNiveau, cohort, groupe)
      const ext = type === 'liste-excel' ? 'xlsx' : 'pdf'
      const a = document.createElement('a'); a.href = blobUrl; a.download = `${type}-${selectedYear}-${selectedFiliere}-Niv${selectedNiveau}.${ext}`; a.click(); window.URL.revokeObjectURL(blobUrl)
      Swal.fire({ icon: 'success', title: 'Succes', text: 'Telechargement reussi.' })
    } catch { Swal.fire({ icon: 'error', title: 'Erreur', text: 'Echec du telechargement.' }) }
  }, [selectedYear, selectedFiliere, selectedNiveau, selectedCohort])

  const handleCapHistory = async () => {
    setCapExporting(true)
    try {
      const url = await InscriptionService.exportCapHistory()
      const a = document.createElement('a'); a.href = url; a.download = 'liste_etudiants_cap.pdf'; a.click(); window.URL.revokeObjectURL(url)
    } catch { Swal.fire({ icon: 'error', title: 'Erreur', text: 'Impossible de telecharger.' }) }
    finally { setCapExporting(false) }
  }

  if (!loadedOnce) return <LoadingSpinner message="Chargement de la liste des etudiants..." fullPage />

  // react-select options — filiere avec cycle comme StudentsFilter
  const yearOptions    = (filterOptions.years || []).map((y: any) => ({ value: String(typeof y === 'object' ? y.id : y), label: typeof y === 'object' ? (y.libelle || y.academic_year) : y }))
  const filiereOptions = (filterOptions.filieres || []).map((f: any) => ({
    value: String(typeof f === 'object' ? f.id : f),
    label: typeof f === 'object' ? `${f.name || f.title || f.libelle || f.id}${f.cycle?.name ? ` (${f.cycle.name})` : ''}` : f,
  }))
  const niveauOptions  = (filterOptions.niveaux || []).map((n: any) => ({ value: typeof n === 'object' ? n.value : n, label: typeof n === 'object' ? (n.label || n.value) : n }))

  return (
    <>
      <style>{progressCss}</style>
      <CCard className="mb-4 shadow-sm">
        <CCardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <span className="fw-bold">Liste des Etudiants</span>
          <div className="d-flex flex-wrap gap-2">
            <CButton color="success" variant="outline" size="sm" onClick={() => setShowWhatsAppModal(true)}>Envoyer un message</CButton>
            {!hasExistingGroups && (
              <>
                <CButton color="info" variant="outline" size="sm" onClick={handleCreateDefaultGroup}>Groupe unique</CButton>
                <CButton color="success" variant="outline" size="sm" onClick={() => groupCreation.initializeGroups()}>Creer des groupes</CButton>
              </>
            )}
            <CButton color="success" variant="outline" size="sm" disabled={capExporting} onClick={handleCapHistory}>{capExporting ? 'En cours...' : 'Telecharger tous (PDF)'}</CButton>
            <CButton color="danger" variant="outline" size="sm" onClick={() => handleExport('liste-pdf')}>Exporter PDF</CButton>
            <CButton color="success" variant="outline" size="sm" onClick={() => handleExport('liste-excel')}>Exporter Excel</CButton>
            <CButton color="primary" variant="outline" size="sm" onClick={() => handleExport('fiche-presence')}>Fiche de presence</CButton>
            <CButton color="primary" variant="outline" size="sm" onClick={() => handleExport('fiche-emargement')}>Fiche d'emargement</CButton>
            <CButton color="warning" size="sm" onClick={openAdvanceModal}>Passage annee sup.</CButton>
          </div>
        </CCardHeader>

        <CCardBody>
          {error && <CAlert color="danger">{error}</CAlert>}
          <StudentsFilter filterOptions={filterOptions} selectedYear={selectedYear} selectedFiliere={selectedFiliere} selectedNiveau={selectedNiveau} selectedCohort={selectedCohort} selectedRedoublant={selectedRedoublant} searchQuery={localSearchQuery} onFilterChange={handleFilterChange} onSearchChange={handleSearchChange} showSearch showNiveau showCohort showRedoublant />
          <div className="sl-progress" aria-hidden={!loading} style={{ visibility: loading ? 'visible' : 'hidden' }}><span /></div>
          <div className="sl-status" role="status" aria-live="polite">{loading ? <><CSpinner size="sm" color="primary" className="me-2" />Mise a jour...</> : '\u00A0'}</div>
          <div style={{ opacity: loading ? 0.45 : 1, transition: 'opacity .15s', pointerEvents: loading ? 'none' : undefined }} aria-busy={loading}>
            <StudentTable students={students} loading={false} onRowClick={handleRowClick} onAssignResponsible={handleAssignResponsible} groupResponsibleMap={groupResponsibleMap} assigningId={assigningId} onTransferYear={(s: any) => setTransferYearStudent(s)} />
          </div>
          <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setCurrentPage} />
        </CCardBody>
      </CCard>

      <StudentDetailsModal visible={detailsModal.isOpen} student={detailsModal.studentDetails} loading={detailsModal.loading} onClose={detailsModal.close} onEdit={handleOpenEdit} />
      <StudentEditModal visible={editModal.isOpen} formData={editModal.formData} loading={editModal.loading} onClose={editModal.close} onSubmit={editModal.handleSubmit} onChange={editModal.handleChange} />
      <GroupCreationModal visible={groupCreation.allStudentsForGrouping.length > 0} groups={groupCreation.groups} currentGroupIndex={groupCreation.currentGroupIndex} selectedStudents={groupCreation.selectedStudents} allStudentsForGrouping={groupCreation.allStudentsForGrouping} loading={groupCreation.loading} onClose={() => groupCreation.cancelGroupCreation()} onSelectStudent={groupCreation.selectStudent} onSelectAll={groupCreation.selectAll} onDeselectAll={groupCreation.deselectAll} onSelectFirst={groupCreation.selectFirst} onSelectLast={groupCreation.selectLast} onSelectOneInTwo={groupCreation.selectOneInTwo} onValidateGroup={groupCreation.validateGroup} />
      <WhatsAppBroadcastModal visible={showWhatsAppModal} onClose={() => setShowWhatsAppModal(false)} />

      {/* Changer d'annee individuel */}
      {transferYearStudent && (
        <TransferAcademicYearModal visible onClose={() => setTransferYearStudent(null)} student={transferYearStudent}
          onTransfer={async (studentId: number, toAcademicYearId: number, reason: string) => {
            try {
              await InscriptionService.transferAcademicYear(studentId, toAcademicYearId, reason)
              setTransferYearStudent(null)
              Swal.fire({ icon: 'success', title: 'Annee mise a jour', timer: 2000, showConfirmButton: false })
            } catch (e: any) { Swal.fire({ icon: 'error', title: 'Erreur', text: e?.message }) }
          }}
        />
      )}

      {/* Modal passage / changement d'annee en masse */}
      {showAdvanceModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1055, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 12, width: '100%', maxWidth: 680, maxHeight: '92vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,.2)' }}>

            {/* En-tete */}
            <div style={{ padding: '18px 24px 14px', borderBottom: '1px solid #e9ecef', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h5 style={{ margin: 0, fontWeight: 700 }}>Actions en masse</h5>
                <p style={{ margin: '3px 0 0', fontSize: 13, color: '#6c757d' }}>Passage annee superieure · Changement d'annee · Annulation</p>
              </div>
              <button type="button" onClick={() => { setShowAdvanceModal(false); clearSelection() }} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#6c757d' }}>&#x2715;</button>
            </div>

            <div style={{ padding: '18px 24px' }}>

              {/* ═══ Passage en annee superieure ═══ */}
              <div style={{ marginBottom: 20, background: '#f0f7ff', border: '1.5px solid #cce0ff', borderRadius: 10, padding: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 14, margin: '0 0 12px', color: '#1a3c5e' }}>&#x2B06; Passage en annee superieure</p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, marginBottom: 10 }}>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 3 }}>Annee cible *</label>
                    <Select options={yearOptions} value={yearOptions.find(o => o.value === advanceTargetYear) || null} onChange={(o: any) => setAdvanceTargetYear(o?.value || '')} placeholder="Choisir..." isClearable styles={{ control: (b: any) => ({ ...b, minHeight: 34, fontSize: 13 }) }} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 3 }}>Filiere cible *</label>
                    <Select options={filiereOptions} value={filiereOptions.find(o => o.value === advanceTargetDept) || null} onChange={(o: any) => setAdvanceTargetDept(o?.value || '')} placeholder="Choisir..." isClearable styles={{ control: (b: any) => ({ ...b, minHeight: 34, fontSize: 13 }) }} />
                  </div>
                  <div>
                    <label style={{ fontSize: 11, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 3 }}>Niveau cible *</label>
                    <Select options={niveauOptions} value={niveauOptions.find(o => o.value === advanceTargetLevel) || null} onChange={(o: any) => setAdvanceTargetLevel(o?.value || '')} placeholder="Choisir..." isClearable styles={{ control: (b: any) => ({ ...b, minHeight: 34, fontSize: 13 }) }} />
                  </div>
                </div>
                <input type="text" placeholder="Motif (optionnel)" value={advanceReason} onChange={e => setAdvanceReason(e.target.value)} style={{ width: '100%', height: 34, borderRadius: 6, border: '1px solid #ced4da', padding: '0 10px', fontSize: 13, marginBottom: 10 }} />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" onClick={handleBulkAdvance} disabled={advancing || !selectedStudentIds.length || !advanceTargetYear || !advanceTargetDept || !advanceTargetLevel} style={{ padding: '7px 20px', borderRadius: 8, border: 'none', background: !selectedStudentIds.length || !advanceTargetYear || !advanceTargetDept || !advanceTargetLevel ? '#ccc' : '#0d6efd', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {advancing && <CSpinner size="sm" />}
                    {advancing ? 'En cours...' : `Faire passer (${selectedStudentIds.length})`}
                  </button>
                </div>
              </div>

              {/* ═══ Changer d'annee ═══ */}
              <div style={{ marginBottom: 20, background: '#f8f9fa', border: '1.5px solid #dee2e6', borderRadius: 10, padding: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 14, margin: '0 0 12px', color: '#495057' }}>&#x21B7; Changer d'annee academique</p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 8 }}>
                  <div style={{ flex: '1 1 180px' }}>
                    <label style={{ fontSize: 11, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 3 }}>Annee cible *</label>
                    <Select options={yearOptions} value={yearOptions.find(o => o.value === bulkTransferYear) || null} onChange={(o: any) => setBulkTransferYear(o?.value || '')} placeholder="Choisir..." isClearable styles={{ control: (b: any) => ({ ...b, minHeight: 34, fontSize: 13 }) }} />
                  </div>
                  <input type="text" placeholder="Motif (optionnel)" value={bulkTransferReason} onChange={e => setBulkTransferReason(e.target.value)} style={{ flex: '1 1 180px', height: 34, borderRadius: 6, border: '1px solid #ced4da', padding: '0 10px', fontSize: 13 }} />
                  <button type="button" onClick={handleBulkTransferYear} disabled={bulkTransferring || !selectedStudentIds.length || !bulkTransferYear} style={{ padding: '7px 16px', borderRadius: 8, border: 'none', background: !selectedStudentIds.length || !bulkTransferYear ? '#ccc' : '#6c757d', color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                    {bulkTransferring && <CSpinner size="sm" />}
                    {bulkTransferring ? 'En cours...' : `Changer (${selectedStudentIds.length})`}
                  </button>
                </div>
              </div>

              {/* ═══ Annuler passage ═══ */}
              <div style={{ marginBottom: 20, background: '#fff5f5', border: '1.5px solid #fcc', borderRadius: 10, padding: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 14, margin: '0 0 8px', color: '#dc3545' }}>&#x21A9; Annuler un passage</p>
                <p style={{ fontSize: 12, color: '#6c757d', margin: '0 0 10px' }}>Selectionnez les etudiants et l'annee dans laquelle le passage a ete fait par erreur.</p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <div style={{ flex: '1 1 200px' }}>
                    <label style={{ fontSize: 11, fontWeight: 600, color: '#495057', display: 'block', marginBottom: 3 }}>Annee du passage a annuler *</label>
                    <Select options={yearOptions} value={yearOptions.find(o => o.value === undoTargetYear) || null} onChange={(o: any) => setUndoTargetYear(o?.value || '')} placeholder="Choisir..." isClearable styles={{ control: (b: any) => ({ ...b, minHeight: 34, fontSize: 13 }) }} />
                  </div>
                  <button type="button" onClick={handleUndoAdvance} disabled={undoing || !selectedStudentIds.length || !undoTargetYear} style={{ padding: '7px 16px', borderRadius: 8, border: 'none', background: !selectedStudentIds.length || !undoTargetYear ? '#ccc' : '#dc3545', color: '#fff', cursor: 'pointer', fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
                    {undoing && <CSpinner size="sm" />}
                    {undoing ? 'Annulation...' : `Annuler passage (${selectedStudentIds.length})`}
                  </button>
                </div>
              </div>

              {/* ═══ Liste etudiants ═══ */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <p style={{ fontWeight: 700, margin: 0, fontSize: 14 }}>
                    Etudiants ({selectedStudentIds.length}/{allFilteredStudents.length})
                    {loadingAllStudents && <span style={{ fontSize: 12, color: '#6c757d', marginLeft: 8 }}>Chargement...</span>}
                  </p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" onClick={selectAllStudents} disabled={loadingAllStudents} style={{ fontSize: 12, padding: '3px 10px', borderRadius: 6, border: '1px solid #0d6efd', background: '#e7f1ff', color: '#0d6efd', cursor: 'pointer', fontWeight: 600 }}>Tout selectionner</button>
                    <button type="button" onClick={clearSelection} style={{ fontSize: 12, padding: '3px 10px', borderRadius: 6, border: '1px solid #6c757d', background: '#f8f9fa', color: '#6c757d', cursor: 'pointer', fontWeight: 600 }}>Effacer</button>
                  </div>
                </div>
                <div style={{ maxHeight: 240, overflowY: 'auto', border: '1px solid #dee2e6', borderRadius: 8 }}>
                  {loadingAllStudents ? (
                    <div style={{ textAlign: 'center', padding: '24px 0', color: '#6c757d', fontSize: 13 }}><CSpinner size="sm" className="me-2" />Chargement...</div>
                  ) : !allFilteredStudents.length ? (
                    <p style={{ textAlign: 'center', color: '#6c757d', padding: '20px 0', fontSize: 13 }}>Aucun etudiant. Appliquez des filtres.</p>
                  ) : allFilteredStudents.map((s: any) => (
                    <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', borderBottom: '1px solid #f1f3f5', cursor: 'pointer', background: selectedStudentIds.includes(s.id) ? '#e7f1ff' : 'transparent' }}>
                      <input type="checkbox" checked={selectedStudentIds.includes(s.id)} onChange={() => toggleSelectStudent(s.id)} style={{ width: 15, height: 15 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.nomPrenoms}</p>
                        <p style={{ margin: 0, fontSize: 11, color: '#6c757d' }}>{s.matricule ?? 'N/A'} &middot; {s.filiere} &middot; Niv.{s.niveau} &middot; {s.annee}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Pied */}
            <div style={{ padding: '12px 24px', borderTop: '1px solid #e9ecef', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => { setShowAdvanceModal(false); clearSelection() }} style={{ padding: '8px 20px', borderRadius: 8, border: '1px solid #ced4da', background: '#f8f9fa', cursor: 'pointer', fontWeight: 600, fontSize: 14 }}>Fermer</button>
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
