import { useStore } from '@nanostores/react'
import { useMemo } from 'react'
import { useLocation } from 'react-router'

import type { Translations } from '@/i18n'
import { Settings2 } from '@/lib/icons'
import { $activeConnectionId } from '@/store/connections'
import { $settingsScopeProfile } from '@/store/settings-scope'

import { agentSettingsPageHref, agentSettingsSearchDestinations } from '../agent-settings/search-destinations'

/** The active agent's own settings pages as palette rows. */
export function useAgentSettingsItems(go: (path: string) => () => void, locale: string, t: Translations) {
  const location = useLocation()
  const activeConnectionId = useStore($activeConnectionId)
  const settingsScopeProfile = useStore($settingsScopeProfile)
  const params = new URLSearchParams(location.search)
  const agentProfile = params.get('agentProfile') ?? settingsScopeProfile
  const agentConnectionId = params.get('connection') ?? activeConnectionId

  return useMemo(
    () =>
      agentSettingsSearchDestinations(t, locale).map(entry => ({
        detail: entry.description,
        icon: Settings2,
        id: `sp-agent-${entry.id}`,
        keywords: [...entry.keywords, entry.description],
        label: entry.label,
        run: go(agentSettingsPageHref({ connectionId: agentConnectionId, profile: agentProfile }, entry.id))
      })),
    [agentConnectionId, agentProfile, go, locale, t]
  )
}
