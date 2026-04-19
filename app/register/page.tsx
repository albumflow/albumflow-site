'use client'

import { FormEvent, useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function RegisterPage() {
  const [step, setStep] = useState<'register' | 'confirm'>('register')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleRegister(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    const { error } = await supabase.auth.signUp({
      email,
      password,
    })

    setLoading(false)

    if (error) {
      setMessage(error.message)
      return
    }

    setStep('confirm')
    setMessage('Код отправлен на почту')
  }

  async function handleConfirm(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: 'email',
    })

    setLoading(false)

    if (error) {
      setMessage(error.message)
      return
    }

    setMessage('Почта подтверждена')
  }

  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-zinc-950 p-6">
        <h1 className="text-3xl font-semibold mb-6">
          {step === 'register' ? 'Регистрация' : 'Подтверждение'}
        </h1>

        {step === 'register' ? (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block mb-2 text-sm text-zinc-300">Электронная почта</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@mail.ru"
                className="w-full rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 outline-none"
                required
              />
            </div>

            <div>
              <label className="block mb-2 text-sm text-zinc-300">Пароль</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Введите пароль"
                className="w-full rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 outline-none"
                required
                minLength={6}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-white py-3 text-black font-semibold disabled:opacity-50"
            >
              {loading ? 'Отправка...' : 'Получить код'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-4">
            <div>
              <label className="block mb-2 text-sm text-zinc-300">Код из письма</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Введите код"
                className="w-full rounded-2xl border border-white/10 bg-zinc-900 px-4 py-3 outline-none"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-2xl bg-white py-3 text-black font-semibold disabled:opacity-50"
            >
              {loading ? 'Проверка...' : 'Подтвердить'}
            </button>
          </form>
        )}

        {message && <p className="mt-4 text-sm text-zinc-300">{message}</p>}
      </div>
    </main>
  )
}