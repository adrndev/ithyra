import mongoose from 'mongoose'
import { createApp } from './app'

const port = Number(process.env.PORT ?? 3000)
const mongoUrl = process.env.MONGO_URL ?? 'mongodb://localhost:27017/ithyra'

// Start serving even if Mongo is down; /api/health reports db status.
mongoose
  .connect(mongoUrl, { serverSelectionTimeoutMS: 3000 })
  .then(() => console.log('[db] connected'))
  .catch((err: Error) => console.error(`[db] connection failed: ${err.message}`))

createApp().listen(port, () => console.log(`[server] http://localhost:${port}`))
