import React, { useCallback } from 'react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import frLocale from '@fullcalendar/core/locales/fr'
import { CCard, CCardBody, CCardHeader, CCol, CRow } from '@coreui/react'
import devoirsService from '@/services/devoirs.service'

const CalendrierDivision: React.FC = () => {
  const fetchEvents = useCallback(
    async (info: any, success: any, failure: any) => {
      try {
        const res: any = await devoirsService.getCalendrierDivision({
          du: info.startStr.slice(0, 10),
          au: info.endStr.slice(0, 10),
        })
        success((Array.isArray(res?.data) ? res.data : (res?.data?.data ?? [])).map((e: any) => ({
          id: String(e.id),
          title: e.intitule,
          start: `${e.date}T${e.heure_debut ?? '00:00'}`,
          backgroundColor: e.statut === 'valide' ? '#198754' : e.statut === 'planifie' ? '#0dcaf0' : '#6c757d',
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
            <CCardHeader><strong>Calendrier de la division</strong></CCardHeader>
            <CCardBody>
              <FullCalendar
                plugins={[dayGridPlugin, timeGridPlugin]}
                initialView="timeGridWeek"
                locale={frLocale}
                events={fetchEvents}
                height="auto"
                headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek' }}
              />
            </CCardBody>
          </CCard>
        </CCol>
      </CRow>
    </>
  )
}

export default CalendrierDivision
