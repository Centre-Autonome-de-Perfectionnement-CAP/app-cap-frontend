// src/services/whatsapp.service.ts
//
// Service HTTP pour le module WhatsApp admin.
// Réservé au rôle 'admin' - le contrôle d'accès réel est fait côté backend
// (WhatsAppAdminController::assertAdmin) ; ce service ne fait qu'appeler l'API.
//
// Types alignés EXACTEMENT sur les réponses réelles de WhatsAppAdminController.php
// (pas d'enveloppe {success,data} - Laravel renvoie du JSON plat sur ces endpoints).

import HttpService from './http.service'

const BASE = 'whatsapp/admin'

export interface WhatsAppStatus {
  node_running: boolean
  status: 'connected' | 'connecting' | 'disconnected' | 'unreachable'
  phone: string | null
  display_name: string | null
  connected_at: string | null
  qr: string | null // data URL PNG, présent seulement si status !== 'connected'
}

export interface WaMessageLogRow {
  id: number
  recipient: string
  message: string
  context: string | null
  module: string | null          // détecté automatiquement côté Laravel (namespace de l'appelant)
  file_name: string | null
  media_type: 'text' | 'image' | 'document'
  status: 'queued' | 'sending' | 'sent' | 'failed'
  attempts: number
  last_error: string | null
  queued_at: string | null
  sent_at: string | null
  created_at: string
  updated_at: string
  day: string                     // jour de mise en file (AAAA-MM-JJ, heure du serveur)
}

// Forme standard de Laravel paginate()
export interface PaginatedResponse<T> {
  data: T[]
  current_page: number
  last_page: number
  total: number
  per_page: number
}

export interface ModuleCount {
  module: string
  total: number
}

export interface MessageFilters {
  status?: 'sent' | 'failed' | 'queued' | 'sending'
  module?: string
  from?: string   // AAAA-MM-JJ inclus
  to?: string     // AAAA-MM-JJ inclus
}

export interface DayCount {
  date: string
  total: number
}

// Relance groupée : sélection (ids), journées entières (days) ou tout ce qui
// correspond aux filtres (all).
export interface RetryRequest {
  ids?: number[]
  days?: string[]
  all?: boolean
  module?: string
  from?: string
  to?: string
}

export interface RetryResult {
  success: boolean
  queued: number
  skipped: number
  reasons: Array<{ reason: string; total: number }>
  remaining: number
}

export interface QueueItem {
  id: number
  priority: 1 | 2 | 3
  recipient: string
  module: string | null
  context: string | null
  message: string
  file_name: string | null
  is_retry: boolean
  attempts: number
  sending: boolean
  available_at: string
  created_at: string
}

export interface QueueResponse {
  counts: { p1: number; p2: number; p3: number }
  total: number
  items: QueueItem[]
  truncated: boolean
}

export interface WhatsAppStats {
  queued: number
  sending: number
  sent: number
  failed: number
  total: number
  by_priority: { p1: number; p2: number; p3: number }
  by_module: Array<{ module: string; sent: number; failed: number; total: number }>
}

class WhatsAppService {
  getStatus = async (): Promise<WhatsAppStatus> => {
    return HttpService.get(`${BASE}/status`)
  }

  logout = async (): Promise<{ success: boolean }> => {
    return HttpService.delete(`${BASE}/session`)
  }

  getMessages = async (filters: MessageFilters, page = 1): Promise<PaginatedResponse<WaMessageLogRow>> => {
    return HttpService.get(`${BASE}/messages`, { params: { ...filters, page } })
  }

  getDays = async (filters: MessageFilters): Promise<DayCount[]> => {
    return HttpService.get(`${BASE}/messages/days`, { params: filters })
  }

  getModules = async (): Promise<ModuleCount[]> => {
    return HttpService.get(`${BASE}/messages/modules`)
  }

  retryMessage = async (id: number): Promise<{ success: boolean; error: string | null; message: WaMessageLogRow }> => {
    return HttpService.post(`${BASE}/messages/${id}/retry`)
  }

  retryMany = async (request: RetryRequest): Promise<RetryResult> => {
    return HttpService.post(`${BASE}/messages/retry`, request)
  }

  getQueue = async (priority?: 1 | 2 | 3): Promise<QueueResponse> => {
    return HttpService.get(`${BASE}/queue`, { params: { priority } })
  }

  getStats = async (): Promise<WhatsAppStats> => {
    return HttpService.get(`${BASE}/stats`)
  }
}

export default new WhatsAppService()
