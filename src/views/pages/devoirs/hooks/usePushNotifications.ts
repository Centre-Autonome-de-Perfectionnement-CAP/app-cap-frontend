// Tâche 15 — Hook d'abonnement Web Push pour le module Devoirs (PWA-07)
// Demande le consentement push, subscribe la VAPID key et envoie l'endpoint au serveur.

import { useState, useEffect } from 'react'
import HttpService from '@/services/http.service.ts'

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? ''

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4)
  const b64 = (base64 + pad).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(b64)
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)))
}

export type PushStatus = 'idle' | 'requesting' | 'subscribed' | 'denied' | 'unsupported'

export function usePushNotifications() {
  const [status, setStatus] = useState<PushStatus>('idle')

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setStatus('unsupported')
      return
    }
    if (Notification.permission === 'denied') setStatus('denied')
    if (Notification.permission === 'granted') setStatus('subscribed')
  }, [])

  const subscribe = async () => {
    if (!('serviceWorker' in navigator)) return
    setStatus('requesting')

    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') { setStatus('denied'); return }

      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: VAPID_PUBLIC_KEY ? urlBase64ToUint8Array(VAPID_PUBLIC_KEY) : undefined,
      } as PushSubscriptionOptionsInit)

      // Envoyer la subscription au backend (tâche 08 — PushService)
      await HttpService.post('devoirs/push/subscribe', {
        endpoint: sub.endpoint,
        p256dh:   btoa(String.fromCharCode(...new Uint8Array(sub.getKey('p256dh') ?? new ArrayBuffer(0)))),
        auth:     btoa(String.fromCharCode(...new Uint8Array(sub.getKey('auth') ?? new ArrayBuffer(0)))),
      })

      setStatus('subscribed')
    } catch {
      setStatus('idle')
    }
  }

  return { status, subscribe }
}
