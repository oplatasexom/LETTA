import { createTransport } from 'nodemailer'
import type { SMTPTransportOptions, SendMailOptions } from 'nodemailer'
import { buildLeadMessage, renderPlainText, telegramLeadMessage } from './message'
import type { ManagersChat, TgMessage } from './telegram'
import type { LeadChannel } from './types'

export const SMTP_TLS_MODES = ['tls', 'starttls', 'none'] as const
export type SmtpTls = typeof SMTP_TLS_MODES[number]

export interface EmailSettings {
  host: string
  port: number
  tls: SmtpTls
  user?: string
  password?: string
  from: string
  to: string[]
}

export interface MailTransport {
  sendMail: (mail: SendMailOptions) => Promise<unknown>
}

export function createEmailChannel(
  settings: EmailSettings,
  makeTransport: (options: SMTPTransportOptions) => MailTransport = createTransport,
): LeadChannel {
  let transport: MailTransport | undefined

  return {
    name: 'email',
    async send(record) {
      transport ??= makeTransport({
        host: settings.host,
        port: settings.port,
        secure: settings.tls === 'tls',
        requireTLS: settings.tls === 'starttls',
        ignoreTLS: settings.tls === 'none',
        auth: settings.user ? { user: settings.user, pass: settings.password } : undefined,
        connectionTimeout: 15_000,
        greetingTimeout: 15_000,
        socketTimeout: 30_000,
      })

      const message = buildLeadMessage(record)
      const { name, email } = record.lead

      await transport.sendMail({
        from: settings.from,
        to: settings.to,
        subject: message.subject,
        text: renderPlainText(message),
        ...(email ? { replyTo: { name: name.replace(/\s+/g, ' ').trim(), address: email } } : {}),
      })
      return {}
    },
  }
}

/** takeButton — под заявкой кнопка «Взял в работу»; только если бот принимает обновления */
export function createTelegramChannel(chat: ManagersChat, { takeButton }: { takeButton: boolean }): LeadChannel {
  return {
    name: 'telegram',
    async send(record) {
      const message = await chat.call<TgMessage | undefined>('sendMessage', { ...telegramLeadMessage(record, takeButton) })
      return { messageId: message?.message_id }
    },
  }
}
