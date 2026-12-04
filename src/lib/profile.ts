import type { UserProfile } from '../types'

// The name the user actually chose. Older accounts were created with the
// placeholder "User"; treat that as no name at all.
export function chosenName(profile: Pick<UserProfile, 'name'> | null | undefined): string {
  const name = profile?.name?.trim() ?? ''
  return name.toLowerCase() === 'user' ? '' : name
}

// Name for places that must show *something* (sidebar, profile): the chosen
// name, else the local part of the e-mail address.
export function displayName(profile: Pick<UserProfile, 'name'> | null | undefined, email?: string | null): string {
  return chosenName(profile) || email?.split('@')[0] || ''
}
