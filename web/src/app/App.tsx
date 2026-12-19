import { Route, Routes } from 'react-router'
import { Toaster } from 'react-hot-toast'
import { Account } from '../pages/account/Account'
import { AnalysisDetail } from '../pages/analyses/AnalysisDetail'
import { Analyses } from '../pages/analyses/Analyses'
import { Applications } from '../pages/applications/Applications'
import { Dashboard } from '../pages/Dashboard'
import { ForgotPassword } from '../pages/ForgotPassword'
import { Jobs } from '../pages/jobs/Jobs'
import { Landing } from '../pages/Landing'
import { Login } from '../pages/Login'
import { NotFound } from '../pages/NotFound'
import { Register } from '../pages/Register'
import { Resumes } from '../pages/resumes/Resumes'
import { Users } from '../pages/users/Users'
import { AppShell } from './AppShell'
import { GuestOnly, RequireAdmin, RequireAuth } from './guards'

export function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />

        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>

        <Route element={<RequireAuth />}>
          <Route path="/app" element={<AppShell />}>
            <Route index element={<Dashboard />} />
            <Route path="jobs" element={<Jobs />} />
            <Route path="applications" element={<Applications />} />
            <Route path="resumes" element={<Resumes />} />
            <Route path="analyses" element={<Analyses />} />
            <Route path="analyses/:id" element={<AnalysisDetail />} />
            <Route path="account" element={<Account />} />
            <Route element={<RequireAdmin />}>
              <Route path="users" element={<Users />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      <Toaster position="top-right" toastOptions={{ style: { borderRadius: 10, fontSize: 15 } }} />
    </>
  )
}
