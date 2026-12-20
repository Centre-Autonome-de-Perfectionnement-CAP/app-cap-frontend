// src/views/pages/whatsapp/components/QueuePanel.tsx
//
// Messages WhatsApp réellement en attente dans la file d'envoi, par priorité :
// P1 la personne vient d'agir, P2 action d'un agent, du système ou relance,
// P3 envoi de masse (dans le créneau du jour). Actualisé toutes les 15 s.

import React, { useCallback, useEffect, useState } from 'react'
import {
  CBadge,
  CButton,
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
import whatsappService, { type QueueResponse } from '@/services/whatsapp.service'
import { useToast } from '@/contexts'
import './waTable.css'

const REFRESH_MS = 15000

const PRIORITIES: Array<{ value: 1 | 2 | 3; label: string; hint: string }> = [
  { value: 1, label: 'P1', hint: 'La personne vient d’agir' },
  { value: 2, label: 'P2', hint: 'Action d’un agent, du système ou relance' },
  { value: 3, label: 'P3', hint: 'Envoi de masse, dans le créneau du jour' },
]

const when = (iso: string) => new Date(iso).toLocaleString('fr-FR')

const QueuePanel: React.FC = () => {
  const [data,     setData]     = useState<QueueResponse | null>(null)
  const [priority, setPriority] = useState<0 | 1 | 2 | 3>(0)
  const [loading,  setLoading]  = useState(true)
  const { error } = useToast()

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      setData(await whatsappService.getQueue(priority || undefined))
    } catch (e: any) {
      if (!silent) error(e?.message ?? "Impossible de charger la file d'attente.")
    } finally {
      setLoading(false)
    }
  }, [priority]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load()
    const timer = window.setInterval(() => load(true), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [load])

  const counts = data?.counts ?? { p1: 0, p2: 0, p3: 0 }
  const items = data?.items ?? []

  return (
    <>
      {/* Priorités : un clic filtre la liste */}
      <div className="d-flex flex-wrap align-items-stretch gap-2 mb-3">
        <CButton color="secondary" variant={priority === 0 ? undefined : 'outline'} onClick={() => setPriority(0)}>
          Toutes ({(data?.total ?? 0).toLocaleString('fr-FR')})
        </CButton>
        {PRIORITIES.map((p) => (
          <CButton key={p.value} color="secondary" variant={priority === p.value ? undefined : 'outline'}
            className="text-start" onClick={() => setPriority(p.value)}>
            <span className="fw-semibold">{p.label} : {counts[`p${p.value}` as const].toLocaleString('fr-FR')}</span>
            <span className="d-block small">{p.hint}</span>
          </CButton>
        ))}
        <CButton color="link" className="ms-auto align-self-center" onClick={() => load()}>
          <CIcon icon={cilReload} className="me-1" />Actualiser
        </CButton>
      </div>

      {loading ? (
        <div className="text-center py-5"><CSpinner color="primary" /></div>
      ) : items.length === 0 ? (
        <p className="text-muted text-center py-4 mb-0">Aucun message en attente.</p>
      ) : (
        <>
          {/* Téléphone et tablette */}
          <div className="d-lg-none d-flex flex-column gap-2">
            {items.map((it) => (
              <div key={it.id} className="border rounded-3 p-3 bg-white">
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <CBadge color="secondary">P{it.priority}</CBadge>
                  <span className="fw-semibold text-break">{it.recipient}</span>
                  {it.module && <CBadge color="info">{it.module}</CBadge>}
                </div>
                {it.file_name && <div className="small fw-semibold text-secondary mt-2 text-break">Document : {it.file_name}</div>}
                <p className="mb-1 mt-2 text-break" style={{ whiteSpace: 'pre-line', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {it.message || <span className="text-muted fst-italic">-</span>}
                </p>
                <div className="small text-muted">
                  {it.sending ? "En cours d'envoi" : `Prévu à partir du ${when(it.available_at)}`}
                  {it.is_retry && ' · Relance'}
                </div>
              </div>
            ))}
          </div>

          {/* Ordinateur */}
          <div className="d-none d-lg-block">
            <CTable hover small align="middle" className="wa-table mb-0">
              <colgroup>
                <col style={{ width: 90 }} />
                <col style={{ width: 170 }} />
                <col />
                <col style={{ width: 170 }} />
                <col style={{ width: 150 }} />
              </colgroup>
              <CTableHead>
                <CTableRow>
                  <CTableHeaderCell>Priorité</CTableHeaderCell>
                  <CTableHeaderCell>Destinataire</CTableHeaderCell>
                  <CTableHeaderCell>Message</CTableHeaderCell>
                  <CTableHeaderCell>Prévu à partir du</CTableHeaderCell>
                  <CTableHeaderCell>État</CTableHeaderCell>
                </CTableRow>
              </CTableHead>
              <CTableBody>
                {items.map((it) => (
                  <CTableRow key={it.id}>
                    <CTableDataCell><CBadge color="secondary">P{it.priority}</CBadge></CTableDataCell>
                    <CTableDataCell>
                      <div className="fw-semibold text-truncate" title={it.recipient}>{it.recipient}</div>
                      {it.module && <CBadge color="info" className="mt-1">{it.module}</CBadge>}
                    </CTableDataCell>
                    <CTableDataCell>
                      {it.file_name && <div className="text-truncate small fw-semibold text-secondary mb-1" title={it.file_name}>Document : {it.file_name}</div>}
                      <div className="wa-clamp" title={it.message}>{it.message || <span className="text-muted fst-italic">-</span>}</div>
                      {it.context && <div className="text-truncate small text-muted mt-1" title={it.context}>{it.context}</div>}
                    </CTableDataCell>
                    <CTableDataCell className="small">{when(it.available_at)}</CTableDataCell>
                    <CTableDataCell className="small">
                      {it.sending ? "En cours d'envoi" : 'En attente'}
                      {it.is_retry && <div className="text-muted">Relance</div>}
                    </CTableDataCell>
                  </CTableRow>
                ))}
              </CTableBody>
            </CTable>
          </div>

          {data?.truncated && (
            <p className="text-muted small text-center mt-3 mb-0">Seuls les 300 prochains messages sont affichés.</p>
          )}
        </>
      )}
    </>
  )
}

export default QueuePanel
