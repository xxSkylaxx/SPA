import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './auth/AuthProvider'
import { initializeFirebase } from './lib/firebase'
import './index.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('找不到 #root 掛載點')
}

// 先完成 Firebase 初始化（含模擬器連線），再掛載應用程式。
initializeFirebase()

createRoot(rootElement).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
