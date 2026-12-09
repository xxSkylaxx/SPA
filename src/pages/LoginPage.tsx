export default function LoginPage() {
  return (
    <section aria-labelledby="login-title">
      <h1 id="login-title" className="text-2xl font-semibold">
        登入
      </h1>
      <p className="mt-2 text-fg-muted">
        以 Email 與密碼登入，存取屬於自己的財務資料。
      </p>
      <p className="mt-4 text-sm text-fg-subtle">
        註冊、登入與密碼重設會在下一張票實作。
      </p>
    </section>
  )
}
