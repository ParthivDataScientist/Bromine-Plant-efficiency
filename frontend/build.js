import { build } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const frontendDir = path.dirname(__filename).replace(/\\/g, '/')

async function runBuild() {
  try {
    console.log('Starting Vite Build in:', frontendDir)
    await build({
      configFile: path.join(frontendDir, 'vite.config.js')
    })
    console.log('BUILD_SUCCESS')
  } catch (err) {
    console.error('BUILD_ERROR:', err)
    process.exit(1)
  }
}

runBuild()
