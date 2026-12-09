import CIcon from '@coreui/icons-react'
import {
  cilSpeedometer,
  cilCalendar,
  cilList,
  cilCheckCircle,
  cilPeople,
  cilTask,
  cilHistory,
  cilPlus,
} from '@coreui/icons'
import { CNavItem, CNavTitle } from '@coreui/react'

const getDevoirsNavigation = (role: string | null) => {
  const isProf    = role === 'professeur'
  const isRespDiv = role === 'chef-division' || role === 'responsable-division'
  const isAdmin   = role === 'admin'

  // ── Section commune : toujours visible ──────────────────────────────────
  const nav: any[] = [
    { component: CNavTitle, name: 'CAP Devoirs' },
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

  // ── Section Enseignant (professeur ou admin) ─────────────────────────────
  if (isProf || isAdmin) {
    nav.push(
      { component: CNavTitle, name: 'Mes devoirs' },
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

  // ── Section Responsable Division (ou admin) ──────────────────────────────
  if (isRespDiv || isAdmin) {
    nav.push(
      { component: CNavTitle, name: 'Division' },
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

  // ── Section Administration (admin uniquement) ────────────────────────────
  if (isAdmin) {
    nav.push(
      { component: CNavTitle, name: 'Administration' },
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
