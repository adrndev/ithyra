import express, { type ErrorRequestHandler } from 'express'
import mongoose from 'mongoose'
import { riftRouter } from './rift'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json({ limit: '100kb' }))

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'up' : 'down' })
  })

  app.use('/api/rift', riftRouter())

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error(err)
    // Never leak internals; 4xx errors from body-parser etc. carry a safe status.
    const status = typeof err?.status === 'number' && err.status < 500 ? err.status : 500
    res.status(status).json({ error: status === 500 ? 'Internal error' : err.message })
  }
  app.use(onError)
  return app
}
