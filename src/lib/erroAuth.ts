/** Mensagens do Supabase Auth em português. */
export function traduzErroAuth(msg: string) {
  const m = msg.toLowerCase()
  if (m.includes('invalid login')) return 'E-mail ou senha não conferem.'
  if (m.includes('already registered')) return 'Esse e-mail já tem conta. Tente entrar.'
  if (m.includes('password should be')) return 'A senha precisa de pelo menos 6 caracteres.'
  if (m.includes('signups not allowed') || m.includes('signup is disabled')) return 'Novos cadastros estão fechados.'
  if (m.includes('email not confirmed')) return 'Confirme o e-mail antes de entrar (ou desligue "Confirm email" no Supabase).'
  if (m.includes('rate limit')) return 'Muitas tentativas. Espere um minuto e tente de novo.'
  return msg
}
