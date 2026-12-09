import CIcon from '@coreui/icons-react'
import {
  cilSpeedometer,
  cilCalendar,
  cilList,
  cilPencil,
  cilCheckCircle,
  cilPeople,
  cilTask,
  cilHistory,
  cilPlus,
} from '@coreui/icons'
import { CNavItem, CNavTitle } from '@coreui/react'

const getDevoirsNavigation = (role: string | null) => {
  const isEnseignant        = role === 'professeur'
  const isResponsableDivision = role === 'chef-division' || role === 'responsable-division'
  const isAdmin             = role === 'admin'

  const nav: any[] = [
    {
      component: CNavTitle,
      name: 'CAP Devoirs',
    },
    {
      component: CNavItem,
      name: 'Dashboard',
      to: '/devoirs/dashboard',
      icon: <CIcon icon={cilSpeedometer} customClassName="nav-icon" />,
    },
    {
      component: CNavItem,
      name: 'Calendrier',
      to: '/devoirs/calendrier',
      icon: <CIcon icon={cilCalendar} customClassName="nav-icon" />,
    },
  ]

  if (isEnseignant || isAdmin) {
    nav.push(
      {
        component: CNavTitle,
        name: 'Mes devoirs',
      },
      {
        component: CNavItem,
        name: 'Mes devoirs',
        to: '/devoirs/mes-devoirs',
        icon: <CIcon icon={cilList} customClassName="nav-icon" />,
      },
      {
        component: CNavItem,
        name: 'Nouveau devoir',
        to: '/devoirs/nouveau',
        icon: <CIcon icon={cilPlus} customClassName="nav-icon" />,
      },
      {
        component: CNavItem,
        name: 'Mes surveillances',
        to: '/devoirs/mes-surveillances',
        icon: <CIcon icon={cilPeople} customClassName="nav-icon" />,
      },
    )
  }

  if (isResponsableDivision || isAdmin) {
    nav.push(
      {
        component: CNavTitle,
        name: 'Validation',
      },
      {
        component: CNavItem,
        name: 'À valider',
        to: '/devoirs/validation/file',
        icon: <CIcon icon={cilCheckCircle} customClassName="nav-icon" />,
      },
      {
        component: CNavItem,
        name: 'Calendrier division',
        to: '/devoirs/validation/calendrier',
        icon: <CIcon icon={cilCalendar} customClassName="nav-icon" />,
      },
      {
        component: CNavItem,
        name: 'Tableau de bord',
        to: '/devoirs/kpi',
        icon: <CIcon icon={cilTask} customClassName="nav-icon" />,
      },
    )
  }

  if (isAdmin) {
    nav.push(
      {
        component: CNavTitle,
        name: 'Administration',
      },
      {
        component: CNavItem,
        name: "Journal d'audit",
        to: '/devoirs/audit',
        icon: <CIcon icon={cilHistory} customClassName="nav-icon" />,
      },
    )
  }

  return nav
}

export default getDevoirsNavigation
