// What every comments component on the page shares: one client, who is signed in, Remark42's settings, the counts
import type { R42Config, R42User } from './remark42'
import { computed, ref, shallowRef } from 'vue'
import { createClient } from './remark42'

/** undefined while it is being asked, null when nobody is signed in */
export const me = ref<R42User | null>()
export const config = shallowRef<R42Config>()
export const adminIds = computed(() => new Set(config.value?.admins ?? []))
export const client = createClient({
  onSignedOut: () => me.value = null,
})
export const isAdmin = computed(() => !!me.value && adminIds.value.has(me.value.id))

let started: Promise<void> | undefined
/** Who is signed in and Remark42's settings, asked once per page load */
export function startSession(): Promise<void> {
  return started ??= Promise.all([
    client.user().then(user => me.value = user, () => me.value = null),
    client.config().then(c => config.value = c, () => {}),
  ]).then(() => {})
}

/** Asked again after a sign-in or sign-out, which change the token as well */
export async function refreshMe() {
  client.refresh()
  me.value = await client.user().catch(() => null)
}

export const countRevision = ref(0)
const counts = new Map<string, Promise<number>>()
/** A thread's count, asked once per page load whoever shows it (the facts row, the reserved height) */
export function countOf(url: string): Promise<number> {
  let count = counts.get(url)
  if (!count) {
    count = client.count(url).then(r => r.count)
    count.catch(() => counts.delete(url))
    counts.set(url, count)
  }
  return count
}
/** A thread changed here (a post, a delete): the next ask goes to Remark42 */
export function forgetCount(url: string) {
  counts.delete(url)
  countRevision.value++
}
