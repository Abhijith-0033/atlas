// Deletes the signed-in user's account and everything tied to it. Needs the password again, so a stolen session alone cannot do this.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const env = (k: string) => Deno.env.get(k) ?? ''
const BUCKET = 'attachments'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth, error: authError } = await admin.auth.getUser(jwt)
  const user = auth?.user
  if (authError || !user?.email) return json({ error: 'You are not signed in.' }, 401)

  const { password } = (await req.json().catch(() => ({}))) as { password?: unknown }
  if (typeof password !== 'string' || !password) return json({ error: 'Enter your password to confirm.' }, 400)
  const anon = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { auth: { persistSession: false } })
  const { error: pwError } = await anon.auth.signInWithPassword({ email: user.email, password })
  if (pwError) return json({ error: 'That password is not correct.' }, 401)

  // Files first (storage rows are not removed by the database cascade).
  for (let pass = 0; pass < 1000; pass++) {
    const { data: files, error } = await admin.storage.from(BUCKET).list(user.id, { limit: 100 })
    if (error) return json({ error: 'Could not remove your files. Nothing else was deleted.' }, 500)
    if (!files?.length) break
    const { error: rmError } = await admin.storage.from(BUCKET).remove(files.map((f) => `${user.id}/${f.name}`))
    if (rmError) return json({ error: 'Could not remove your files. Nothing else was deleted.' }, 500)
  }

  // Every user-owned table references auth.users with ON DELETE CASCADE, so this removes all records, settings, devices and file details.
  const { error: delError } = await admin.auth.admin.deleteUser(user.id)
  if (delError) return json({ error: 'Could not delete the account. Please try again.' }, 500)
  return json({ ok: true })
})
