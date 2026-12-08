import axios from 'axios'
import { createClient } from '@supabase/supabase-js'

const configuredSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const supabaseUrl = configuredSupabaseUrl
  ?.replace(/\/+$/, '')
  .replace(/\/rest\/v1$/i, '')
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)
// Keep the app renderable when .env has not been filled, but report a clear auth error.
export const supabase = createClient(
  supabaseUrl || 'http://127.0.0.1:54321',
  supabaseAnonKey || 'local-placeholder-key'
)

const apiBaseURL = import.meta.env.PROD
  ? (import.meta.env.VITE_API_URL?.trim() || 'https://foodbridge-lihv.onrender.com')
  : '/api'
// Render's free API can take close to a minute to wake after idle time.
export const api = axios.create({ baseURL: apiBaseURL, timeout: 60000 })

// Attach the Supabase JWT to every request; FastAPI verifies it.
api.interceptors.request.use(async (config) => {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export function errMsg(err) {
  const d = err?.response?.data?.detail
  if (Array.isArray(d)) return d.map((x) => `${x.loc?.slice(-1)[0]}: ${x.msg}`).join(', ')
  if (err?.code === 'ECONNABORTED') return 'FoodBridge took too long to respond. Check that the backend is running and try again.'
  if (!err?.response && err?.config?.url) {
    return import.meta.env.PROD
      ? 'Cannot reach the FoodBridge API. Check the Render API URL and frontend domain settings, then retry in a minute.'
      : 'Cannot reach the FoodBridge backend. Start it with .\\backend\\run_backend.ps1 and try again.'
  }
  return d || err?.message || 'Something went wrong'
}
