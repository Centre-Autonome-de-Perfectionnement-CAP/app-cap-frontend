// src/views/pages/whatsapp/components/MessagesTable.tsx
//
// Tableau paginé filtrable par statut, module et période, regroupé par jour.
// Messages en échec : sélection message par message, par journée entière ou
// par période, puis relance groupée (chaque message repart par la file,
// espacé au rythme d'envoi WhatsApp).

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CBadge,
  CButton,
  CCol,
  CFormCheck,
  CFormInput,
  CFormLabel,
  CFormSelect,
  CModal,
  CModalBody,
  CModalFooter,
  CModalHeader,
  CModalTitle,
  CPagination,
  CPaginationItem,
  CRow,
  CSpinner,
  CTable,
  CTableBody,
  CTableDataCell,
  CTableHead,
  CTableHeaderCell,
  CTableRow,
} from '@coreui/react'
import CIcon from '@coreui/icons-react'
import { cilReload } from '@coreui/icons'
import whatsappService, {
  type MessageFilters,
  type ModuleCount,
  type RetryRequest,
  type WaMessageLogRow,
} from '@/services/whatsapp.service'
import { useToast } from '@/contexts'
import './waTable.css'

interface Props {
  status: 'sent' | 'failed'
}

type Pending = { request: RetryRequest; count: number; label: string }

const plural = (n: number, word: string) => `${n.toLocaleString('fr-FR')} ${word}${n > 1 ? 's' : ''}`

const dayLabel = (day: string) => {
  const d = new Date(`${day}T12:00:00`)
  if (Number.isNaN(d.getTime())) return day
  const s = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const MessagesTable: React.FC<Props> = ({ status }) => {
  const isFailed = status === 'failed'
  const [rows,         setRows]         = useState<WaMessageLogRow[]>([])
  const [page,         setPage]         = useState(1)
  const [lastPage,     setLastPage]     = useState(1)
  const [total,        setTotal]        = useState(0)
  const [loading,      setLoading]      = useState(true)
  const [retryingId,   setRetryingId]   = useState<number | null>(null)
  const [modules,      setModules]      = useState<ModuleCount[]>([])
  const [moduleFilter, setModuleFilter] = useState('')
  const [from,         setFrom]         = useState('')
  const [to,           setTo]           = useState('')
  const [dayCounts,    setDayCounts]    = useState<Record<string, number>>({})
  const [selectedIds,  setSelectedIds]  = useState<Map<number, string>>(new Map())
  const [selectedDays, setSelectedDays] = useState<Set<string>>(new Set())
  const [pending,      setPending]      = useState<Pending | null>(null)
  const [sending,      setSending]      = useState(false)
  const { success, error } = useToast()

  const filters: MessageFilters = useMemo(() => ({
    status,
    module: moduleFilter || undefined,
    from: from || undefined,
    to: to || undefined,
  }), [status, moduleFilter, from, to])

  useEffect(() => {
    whatsappService.getModules().then(setModules).catch(() => {})
  }, [])

  const clearSelection = () => {
    setSelectedIds(new Map())
    setSelectedDays(new Set())
  }

  const load = useCallback(async (p: number) => {
    setLoading(true)
    try {
      const res = await whatsappService.getMessages(filters, p)
      setRows(res.data)
      setLastPage(res.last_page)
      setTotal(res.total)
      setPage(res.current_page)
    } catch (e: any) {
      error(e?.message ?? 'Impossible de charger les messages.')
    } finally {
      setLoading(false)
    }
  }, [filters]) // eslint-disable-line react-hooks/exhaustive-deps

  const loadDays = useCallback(async () => {
    try {
      const days = await whatsappService.getDays(filters)
      setDayCounts(Object.fromEntries(days.map((d) => [d.date, d.total])))
    } catch {
      setDayCounts({})
    }
  }, [filters])

  useEffect(() => {
    clearSelection()
    load(1)
    loadDays()
  }, [load, loadDays])

  const dateOf = (row: WaMessageLogRow) => {
    const d = status === 'sent' ? row.sent_at : (row.queued_at ?? row.created_at)
    return d ? new Date(d).toLocaleString('fr-FR') : '-'
  }

  // Nombre réel de messages sélectionnés : journées entières + messages hors de ces journées.
  const selectedCount = useMemo(() => {
    let n = 0
    selectedDays.forEach((d) => { n += dayCounts[d] ?? 0 })
    selectedIds.forEach((day) => { if (!selectedDays.has(day)) n += 1 })
    return n
  }, [selectedIds, selectedDays, dayCounts])

  const toggleRow = (row: WaMessageLogRow) => {
    setSelectedIds((prev) => {
      const next = new Map(prev)
      if (next.has(row.id)) next.delete(row.id)
      else next.set(row.id, row.day)
      return next
    })
  }

  const toggleDay = (day: string) => {
    setSelectedDays((prev) => {
      const next = new Set(prev)
      if (next.has(day)) next.delete(day)
      else next.add(day)
      return next
    })
  }

  const handleRetry = async (id: number) => {
    setRetryingId(id)
    try {
      const res = await whatsappService.retryMessage(id)
      if (res.success) success("Message remis en file d'envoi.")
      else error(res.error ?? 'Le renvoi a échoué - vérifiez le motif.')
      load(page)
      loadDays()
    } catch (e: any) {
      error(e?.message ?? 'Erreur lors du renvoi.')
    } finally {
      setRetryingId(null)
    }
  }

  const askSelection = () => {
    const ids = [...selectedIds.entries()].filter(([, day]) => !selectedDays.has(day)).map(([id]) => id)
    setPending({
      request: { ids, days: [...selectedDays], module: filters.module, from: filters.from, to: filters.to },
      count: selectedCount,
      label: 'les messages sélectionnés',
    })
  }

  const askAll = () => {
    setPending({
      request: { all: true, module: filters.module, from: filters.from, to: filters.to },
      count: total,
      label: from || to ? 'tous les messages en échec de la période' : 'tous les messages en échec',
    })
  }

  const confirmRetry = async () => {
    if (!pending || sending) return
    setSending(true)
    try {
      const res = await whatsappService.retryMany(pending.request)
      const parts = [`${plural(res.queued, 'message')} remis en file d'envoi.`]
      if (res.skipped > 0) {
        parts.push(`${plural(res.skipped, 'message')} non relancé${res.skipped > 1 ? 's' : ''} : `
          + res.reasons.map((r) => `${r.reason} (${r.total})`).join(' ; '))
      }
      if (res.remaining > 0) parts.push(`Encore ${res.remaining.toLocaleString('fr-FR')} à relancer : recommencez.`)
      res.skipped > 0 ? error(parts.join(' ')) : success(parts.join(' '))
      setPending(null)
      clearSelection()
      load(1)
      loadDays()
    } catch (e: any) {
      error(e?.message ?? 'Erreur lors de la relance.')
    } finally {
      setSending(false)
    }
  }

  // Lignes de la page regroupées par jour (ordre conservé).
  const groups = useMemo(() => {
    const out: Array<{ day: string; rows: WaMessageLogRow[] }> = []
    rows.forEach((row) => {
      const last = out[out.length - 1]
      if (last && last.day === row.day) last.rows.push(row)
      else out.push({ day: row.day, rows: [row] })
    })
    return out
  }, [rows])

  const dayHeader = (day: string) => {
    const label = `${dayLabel(day)} - ${plural(dayCounts[day] ?? 0, 'message')}`
    return isFailed ? (
      <CFormCheck
        id={`wa-day-${day}`}
        checked={selectedDays.has(day)}
        onChange={() => toggleDay(day)}
        label={<span className="fw-semibold">{label}</span>}
      />
    ) : (
      <span className="fw-semibold">{label}</span>
    )
  }

  const rowCheck = (row: WaMessageLogRow) => {
    const byDay = selectedDays.has(row.day)
    return (
      <CFormCheck
        aria-label={`Sélectionner le message pour ${row.recipient}`}
        checked={byDay || selectedIds.has(row.id)}
        disabled={byDay}
        title={byDay ? 'Toute la journée est sélectionnée' : undefined}
        onChange={() => toggleRow(row)}
      />
    )
  }

  const retryButton = (row: WaMessageLogRow, extra = '') => (
    <CButton color="secondary" variant="outline" size="sm" className={extra}
      disabled={retryingId === row.id} onClick={() => handleRetry(row.id)}>
      {retryingId === row.id ? <CSpinner size="sm" /> : <><CIcon icon={cilReload} className="me-1" />Réessayer</>}
    </CButton>
  )

  const colCount = isFailed ? 7 : 4

  return (
    <>
      {/* Barre de filtres */}
      <CRow className="mb-3 align-items-end g-2">
        <CCol xs={12} sm="auto" className="me-sm-auto">
          <span className="text-muted">{plural(total, 'message')}</span>
        </CCol>
        <CCol xs={6} sm="auto">
          <CFormLabel htmlFor={`wa-from-${status}`} className="small text-muted mb-1">Du</CFormLabel>
          <CFormInput id={`wa-from-${status}`} type="date" value={from} max={to || undefined}
            onChange={(e) => setFrom(e.target.value)} />
        </CCol>
        <CCol xs={6} sm="auto">
          <CFormLabel htmlFor={`wa-to-${status}`} className="small text-muted mb-1">Au</CFormLabel>
          <CFormInput id={`wa-to-${status}`} type="date" value={to} min={from || undefined}
            onChange={(e) => setTo(e.target.value)} />
        </CCol>
        {(from || to) && (
          <CCol xs={12} sm="auto">
            <CButton color="link" className="px-0" onClick={() => { setFrom(''); setTo('') }}>Toutes les dates</CButton>
          </CCol>
        )}
        {modules.length > 0 && (
          <CCol xs={12} sm="auto">
            <CFormLabel htmlFor={`wa-module-${status}`} className="small text-muted mb-1">Module</CFormLabel>
            <CFormSelect
              id={`wa-module-${status}`}
              style={{ minWidth: 200 }}
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
            >
              <option value="">Tous les modules</option>
              {modules.map((m) => (
                <option key={m.module} value={m.module}>
                  {m.module} ({m.total})
                </option>
              ))}
            </CFormSelect>
          </CCol>
        )}
      </CRow>

      {/* Relance groupée */}
      {isFailed && total > 0 && (
        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <CButton color="primary" disabled={selectedCount === 0} onClick={askSelection}>
            <CIcon icon={cilReload} className="me-1" />
            Réessayer la sélection{selectedCount > 0 ? ` (${selectedCount.toLocaleString('fr-FR')})` : ''}
          </CButton>
          <CButton color="secondary" variant="outline" onClick={askAll}>
            {from || to ? 'Réessayer toute la période' : 'Tout réessayer'} ({total.toLocaleString('fr-FR')})
          </CButton>
          {selectedCount > 0 && (
            <CButton color="link" className="px-1" onClick={clearSelection}>Effacer la sélection</CButton>
          )}
          <span className="text-muted small w-100">
            Cochez un message, ou un jour pour prendre toute la journée. Les messages repartent un par un, au rythme d'envoi WhatsApp.
          </span>
        </div>
      )}

      {/* Tableau */}
      {loading ? (
        <div className="text-center py-5"><CSpinner color="primary" /></div>
      ) : rows.length === 0 ? (
        <p className="text-muted text-center py-4 mb-0">Aucun message dans cette catégorie.</p>
      ) : (
        <>
          {/* Téléphone et tablette : une carte par message */}
          <div className="d-lg-none d-flex flex-column gap-2">
            {groups.map((g) => (
              <React.Fragment key={g.day}>
                <div className="pt-2">{dayHeader(g.day)}</div>
                {g.rows.map((row) => (
                  <div key={row.id} className="border rounded-3 p-3 bg-white">
                    <div className="d-flex align-items-start justify-content-between gap-2">
                      <div className="d-flex align-items-start gap-2 min-w-0">
                        {isFailed && rowCheck(row)}
                        <div className="min-w-0">
                          <CBadge color="info" className="me-1">{row.module ?? 'inconnu'}</CBadge>
                          <span className="fw-semibold text-break">{row.recipient}</span>
                        </div>
                      </div>
                      {isFailed && retryButton(row, 'flex-shrink-0')}
                    </div>
                    {row.media_type !== 'text' && <CBadge color="secondary" className="mt-2 text-wrap text-break">{row.file_name}</CBadge>}
                    <p className="mb-1 mt-2 text-break" style={{ whiteSpace: 'pre-line', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {row.message || <span className="text-muted fst-italic">-</span>}
                    </p>
                    {isFailed && row.last_error && <p className="text-danger small mb-1 text-break">{row.last_error}</p>}
                    <div className="d-flex flex-wrap gap-2 small text-muted">
                      <span>{dateOf(row)}</span>
                      {row.context && <span className="text-break">· {row.context}</span>}
                      <span>· {plural(row.attempts, 'tentative')}</span>
                    </div>
                  </div>
                ))}
              </React.Fragment>
            ))}
          </div>

          {/* Ordinateur : tableau à largeurs fixes, textes longs coupés proprement, entiers au survol. */}
          <div className="d-none d-lg-block">
            <CTable hover small align="middle" className="wa-table mb-0">
              <colgroup>
                {isFailed && <col style={{ width: 44 }} />}
                <col style={{ width: 170 }} />
                <col />
                {isFailed && <col style={{ width: '26%' }} />}
                <col style={{ width: 92 }} />
                <col style={{ width: 150 }} />
                {isFailed && <col style={{ width: 120 }} />}
              </colgroup>
              <CTableHead>
                <CTableRow>
                  {isFailed && <CTableHeaderCell />}
                  <CTableHeaderCell>Destinataire</CTableHeaderCell>
                  <CTableHeaderCell>Message</CTableHeaderCell>
                  {isFailed && <CTableHeaderCell>Erreur</CTableHeaderCell>}
                  <CTableHeaderCell className="text-center">Tentatives</CTableHeaderCell>
                  <CTableHeaderCell>{status === 'sent' ? 'Envoyé le' : 'Mis en file le'}</CTableHeaderCell>
                  {isFailed && <CTableHeaderCell />}
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {groups.map((g) => (
                  <React.Fragment key={g.day}>
                    <CTableRow className="wa-day">
                      <CTableDataCell colSpan={colCount}>{dayHeader(g.day)}</CTableDataCell>
                    </CTableRow>
                    {g.rows.map((row) => (
                      <CTableRow key={row.id}>
                        {isFailed && <CTableDataCell>{rowCheck(row)}</CTableDataCell>}
                        <CTableDataCell>
                          <div className="fw-semibold text-truncate" title={row.recipient}>{row.recipient}</div>
                          <CBadge color="info" className="mt-1">{row.module ?? 'inconnu'}</CBadge>
                        </CTableDataCell>
                        <CTableDataCell>
                          {row.media_type !== 'text' && row.file_name && (
                            <div className="text-truncate small fw-semibold text-secondary mb-1" title={row.file_name}>Document : {row.file_name}</div>
                          )}
                          <div className="wa-clamp" title={row.message ?? ''}>
                            {row.message || <span className="text-muted fst-italic">-</span>}
                          </div>
                          {row.context && <div className="text-truncate small text-muted mt-1" title={row.context}>{row.context}</div>}
                        </CTableDataCell>
                        {isFailed && (
                          <CTableDataCell>
                            <div className="wa-clamp text-danger small" title={row.last_error ?? ''}>{row.last_error ?? '-'}</div>
                          </CTableDataCell>
                        )}
                        <CTableDataCell className="text-center">
                          <CBadge color={row.attempts > 1 ? 'warning' : 'secondary'}>{row.attempts}</CBadge>
                        </CTableDataCell>
                        <CTableDataCell className="small">{dateOf(row)}</CTableDataCell>
                        {isFailed && <CTableDataCell className="text-end">{retryButton(row)}</CTableDataCell>}
                      </CTableRow>
                    ))}
                  </React.Fragment>
                ))}
              </CTableBody>
            </CTable>
          </div>

          {/* Pagination compacte : lisible à toutes les tailles, même avec beaucoup de pages */}
          {lastPage > 1 && (
            <CPagination align="center" className="mt-3">
              <CPaginationItem disabled={page <= 1} onClick={() => load(page - 1)}>
                Précédent
              </CPaginationItem>
              <CPaginationItem disabled>Page {page} sur {lastPage}</CPaginationItem>
              <CPaginationItem disabled={page >= lastPage} onClick={() => load(page + 1)}>
                Suivant
              </CPaginationItem>
            </CPagination>
          )}
        </>
      )}

      {/* Confirmation de la relance groupée */}
      <CModal visible={pending !== null} onClose={() => !sending && setPending(null)} alignment="center">
        <CModalHeader>
          <CModalTitle>Réessayer l'envoi</CModalTitle>
        </CModalHeader>
        <CModalBody>
          {pending && (
            <>
              <p className="mb-2">
                Remettre en file d'envoi {pending.label} : <strong>{plural(pending.count, 'message')}</strong>.
              </p>
              <p className="text-muted small mb-0">
                Ils partent un par un, au rythme d'envoi WhatsApp. Un message déjà parti entre-temps n'est jamais renvoyé.
              </p>
            </>
          )}
        </CModalBody>
        <CModalFooter>
          <CButton color="secondary" variant="outline" disabled={sending} onClick={() => setPending(null)}>Annuler</CButton>
          <CButton color="primary" disabled={sending} onClick={confirmRetry}>
            {sending ? <CSpinner size="sm" /> : 'Réessayer'}
          </CButton>
        </CModalFooter>
      </CModal>
    </>
  )
}

export default MessagesTable
