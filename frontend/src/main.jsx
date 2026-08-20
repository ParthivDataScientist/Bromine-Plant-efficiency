import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'

import {
  Chart as ChartJS,
  registerables
} from 'chart.js'
import ChartDataLabels from 'chartjs-plugin-datalabels'

// Register all Chart.js modules globally
ChartJS.register(
  ...registerables,
  ChartDataLabels
)

// Set global Chart.js defaults
ChartJS.defaults.color = '#8b95b0'
ChartJS.defaults.borderColor = 'rgba(255, 255, 255, 0.06)'
ChartJS.defaults.font.family = "'Inter', sans-serif"
ChartJS.defaults.font.size = 12
ChartJS.defaults.plugins.datalabels.display = false // Suppress by default, enable explicitly per dataset

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
