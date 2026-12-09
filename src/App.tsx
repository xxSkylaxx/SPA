import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import RequireAuth from './components/RequireAuth'
import DashboardPage from './pages/DashboardPage'
import LoginPage from './pages/LoginPage'
import PlaceholderPage from './pages/PlaceholderPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <RequireAuth>
            <AppShell>
              <Outlet />
            </AppShell>
          </RequireAuth>
        }
      >
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route
          path="/transactions"
          element={
            <PlaceholderPage
              titleId="transactions-title"
              title="交易"
              description="依日期與類別檢視、搜尋與管理自己的交易。"
              emptyMessage="交易功能會在後續票券實作，目前還沒有任何資料。"
            />
          }
        />
        <Route
          path="/budgets"
          element={
            <PlaceholderPage
              titleId="budgets-title"
              title="預算"
              description="設定當月總額與類別上限，並保留歷史月份。"
              emptyMessage="預算功能會在後續票券實作，目前還沒有任何資料。"
            />
          }
        />
        <Route
          path="/goals"
          element={
            <PlaceholderPage
              titleId="goals-title"
              title="財務目標"
              description="追蹤急用金或特定計畫的目標金額與進度。"
              emptyMessage="財務目標功能會在後續票券實作，目前還沒有任何資料。"
            />
          }
        />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  )
}
