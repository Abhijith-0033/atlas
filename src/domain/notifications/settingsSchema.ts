import { z } from 'zod'

const hm = z.string().regex(/^\d{2}:\d{2}$/)
export const notificationSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  browser: z.boolean().default(false),
  summaryTime: hm.default('09:00'),
  categories: z
    .object({ task: z.boolean().default(true), habit: z.boolean().default(true), system: z.boolean().default(true) })
    .default({}),
  quiet: z.object({ enabled: z.boolean().default(false), start: hm.default('22:00'), end: hm.default('07:00') }).default({}),
})
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>
