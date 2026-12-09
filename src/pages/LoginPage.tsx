import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, type Location } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import Button from '../components/Button'
import FormField from '../components/FormField'
import LoadingScreen from '../components/LoadingScreen'
import { authErrorMessage } from '../lib/authErrors'

type Mode = 'signIn' | 'signUp' | 'reset'

const modeContent: Record<
  Mode,
  { title: string; description: string; submit: string }
> = {
  signIn: {
    title: '登入',
    description: '以 Email 與密碼存取屬於自己的財務資料。',
    submit: '登入',
  },
  signUp: {
    title: '註冊',
    description: '建立帳號後就能開始記錄自己的交易。',
    submit: '建立帳號',
  },
  reset: {
    title: '重設密碼',
    description: '輸入註冊用的 Email，我們會寄出重設連結。',
    submit: '寄送重設信',
  },
}

/** 錯誤狀態的警示圖示；裝飾用，訊息文字已表達意義。 */
function AlertIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="mt-0.5 size-4 shrink-0"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5" />
      <path d="M12 16.5h.01" />
    </svg>
  )
}

/** 送出成功的狀態圖示。 */
function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="mt-0.5 size-4 shrink-0 text-income"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 2.5 2.5L16 9" />
    </svg>
  )
}

export default function LoginPage() {
  const location = useLocation()
  const { user, loading, profileError, signIn, signUp, sendPasswordReset } =
    useAuth()
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const from = (location.state as { from?: Location } | null)?.from
  const target = from
    ? `${from.pathname}${from.search}${from.hash}`
    : '/dashboard'

  if (loading) {
    return <LoadingScreen />
  }

  if (user) {
    return <Navigate to={target} replace />
  }

  const content = modeContent[mode]
  const displayError = error ?? profileError

  function switchMode(next: Mode) {
    setMode(next)
    setError(null)
    setNotice(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setNotice(null)
    setSubmitting(true)

    try {
      const trimmedEmail = email.trim()

      if (mode === 'signIn') {
        await signIn(trimmedEmail, password)
      } else if (mode === 'signUp') {
        await signUp(trimmedEmail, password)
      } else {
        await sendPasswordReset(trimmedEmail)
        setNotice(`重設密碼信已寄出，請檢查 ${trimmedEmail} 的信箱。`)
      }
    } catch (caught) {
      setError(authErrorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-4 py-10 text-fg">
      <div className="w-full max-w-md">
        <header>
          <p className="text-sm font-medium text-primary">個人財務</p>
          <h1 className="mt-1 text-2xl font-semibold">{content.title}</h1>
          <p className="mt-1 text-sm text-fg-muted">{content.description}</p>
        </header>

        <div className="mt-6 rounded-lg border border-border bg-surface p-6">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <FormField
              id="auth-email"
              name="email"
              type="email"
              label="電子郵件"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              invalid={Boolean(displayError)}
              describedBy={displayError ? 'auth-error' : undefined}
            />

            {mode === 'reset' ? null : (
              <FormField
                id="auth-password"
                name="password"
                type="password"
                label="密碼"
                autoComplete={
                  mode === 'signUp' ? 'new-password' : 'current-password'
                }
                required
                minLength={mode === 'signUp' ? 6 : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                invalid={Boolean(displayError)}
                describedBy={displayError ? 'auth-error' : undefined}
              />
            )}

            {displayError ? (
              <p
                id="auth-error"
                role="alert"
                className="flex items-start gap-2 text-sm text-danger"
              >
                <AlertIcon />
                <span>{displayError}</span>
              </p>
            ) : null}

            {notice ? (
              <p
                role="status"
                className="flex items-start gap-2 text-sm text-fg"
              >
                <CheckIcon />
                <span>{notice}</span>
              </p>
            ) : null}

            <Button type="submit" fullWidth disabled={submitting}>
              {submitting ? '處理中…' : content.submit}
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4">
            {mode === 'signIn' ? (
              <>
                <Button variant="ghost" onClick={() => switchMode('signUp')}>
                  註冊新帳號
                </Button>
                <Button variant="ghost" onClick={() => switchMode('reset')}>
                  忘記密碼？
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => switchMode('signIn')}>
                返回登入
              </Button>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}
