import React, { useCallback } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin from '@fullcalendar/interaction'
import frLocale from '@fullcalendar/core/locales/fr'
import { CCard, CCardBody, CCardHeader, CCol, CRow } from '@coreui/react'
import { useNavigate } from 'react-router-dom'
import devoirsService from '@/services/devoirs.service'
import { FRONTEND_ROUTES } from '@/constants'

const COLOR_MAP: Record<string, string> = {
  brouillon: '#6c757d', soumis: '#fd7e14', valide: '#198754',
  rejete: '#dc3545', planifie: '#0dcaf0', en_cours: '#0d6efd',
  termine: '#343a40', cloture: '#495057', reporte: '#ffc107', annule: '#dc3545',
}

const CalendrierPage: React.FC = () => {
  const navigate = useNavigate()

  const fetchEvents = useCallback(
    async (info: any, success: any, failure: any) => {
      try {
        const res: any = await devoirsService.getCalendrier({
          du: info.startStr.slice(0, 10),
          au: info.endStr.slice(0, 10),
        })
        success((Array.isArray(res?.data) ? res.data : (res?.data?.data ?? [])).map((e: any) => ({
          id: String(e.id),
          title: e.title,
          start: e.start,
          end: e.end,
          backgroundColor: COLOR_MAP[e.statut] ?? '#6c757d',
          borderColor: COLOR_MAP[e.statut] ?? '#6c757d',
          extendedProps: e,
        })))
      } catch { failure() }
    }, []
  )

  return (
    <>
      <CRow>
        <CCol xs={12}>
          <CCard className="mb-4">
            <CCardHeader><strong>Calendrier des devoirs</strong></CCardHeader>
            <CCardBody>
              <FullCalendar
                plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                initialView="dayGridMonth"
                locale={frLocale}
                headerToolbar={{
                  left: 'prev,next today',
                  center: 'title',
                  right: 'dayGridMonth,timeGridWeek',
                }}
                events={fetchEvents}
                eventClick={({ event }) => navigate(FRONTEND_ROUTES.DEVOIRS.DETAIL(Number(event.id)))}
                height="auto"
              />
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </>
  )
}

export default CalendrierPage
