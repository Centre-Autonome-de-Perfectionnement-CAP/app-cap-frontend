import React from 'react'
import CIcon from '@coreui/icons-react'
import {
  cilTask, cilCalendar, cilCheckCircle, cilPeople,
  cilPlus, cilList, cilSpeedometer, cilHistory,
} from '@coreui/icons'
import { CNavGroup, CNavItem, CNavTitle } from '@coreui/react'

const getDevoirsNavigation = (role: string | null) => {
  const nav: any[] = [
    { component: CNavTitle, name: 'CAP Devoirs' },
    {
      component: CNavItem,
      name: 'Tableau de bord',
      to: '/devoirs/dashboard',
      icon: <CIcon icon={cilSpeedometer} className="nav-icon" />,
    },
    {
      component: CNavItem,
      name: 'Calendrier',
      to: '/devoirs/calendrier',
      icon: <CIcon icon={cilCalendar} className="nav-icon" />,
    },
  ]

  // Enseignant : proposer et gérer ses devoirs
  if (role === 'professeur' || role === 'admin') {
    nav.push(
      { component: CNavTitle, name: 'Mes devoirs' },
      {
        component: CNavItem,
        name: 'Mes devoirs',
        to: '/devoirs/mes-devoirs',
        icon: <CIcon icon={cilList} className="nav-icon" />,
      },
      {
        component: CNavItem,
        name: 'Nouveau devoir',
        to: '/devoirs/nouveau',
        icon: <CIcon icon={cilPlus} className="nav-icon" />,
      },
    )
  }

  // Responsable Division : valider, affecter, déroger
  if (role === 'chef-division' || role === 'responsable-division' || role === 'admin') {
    nav.push(
      { component: CNavTitle, name: 'Validation' },
      {
        component: CNavItem,
        name: 'À valider',
        to: '/devoirs/validation/file',
        icon: <CIcon icon={cilCheckCircle} className="nav-icon" />,
      },
      {
        component: CNavItem,
        name: 'Calendrier division',
        to: '/devoirs/validation/calendrier',
        icon: <CIcon icon={cilCalendar} className="nav-icon" />,
      },
    )
  }

  // Surveillant
  if (role === 'professeur' || role === 'admin') {
    nav.push(
      { component: CNavTitle, name: 'Surveillance' },
      {
        component: CNavItem,
        name: 'Mes surveillances',
        to: '/devoirs/mes-surveillances',
        icon: <CIcon icon={cilPeople} className="nav-icon" />,
      },
    )
  }

  // Admin : audit
  if (role === 'admin') {
    nav.push(
      { component: CNavTitle, name: 'Administration' },
      {
        component: CNavItem,
        name: 'Journal d\'audit',
        to: '/devoirs/audit',
        icon: <CIcon icon={cilHistory} className="nav-icon" />,
      },
    )
  }

  return nav
}

export default getDevoirsNavigation
