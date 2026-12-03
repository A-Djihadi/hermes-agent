import type { Translations } from '@/i18n'
import { Palette } from '@/lib/icons'

import { settingSearchTargets } from './settings-manifest'
import { type SettingsSearchEntry } from './settings-search'
import { settingsSubpageForTarget, settingsSubpageIcon, settingsSubpages } from './subpages'

/** Every searchable Appearance row, grouped by the sub-page it lives on. */
export function appearanceSearchEntries(t: Translations, locale: string): SettingsSearchEntry[] {
  const subpages = new Map(
    settingsSubpages('config:appearance').map(page => [
      page.id,
      { icon: settingsSubpageIcon(page, Palette), label: t.settings.subpages[page.labelKey] }
    ])
  )

  return settingSearchTargets(t, true, locale)
    .filter(target => target.view === 'config:appearance')
    .map(({ description, id, keywords, label, view }) => {
      const subpage = settingsSubpageForTarget(view, undefined, id)
      const page = subpage ? subpages.get(subpage) : undefined

      return {
        context: page?.label ?? t.settings.sections.appearance,
        description,
        icon: page?.icon ?? Palette,
        id: `setting:${id}`,
        keywords,
        label,
        target: { setting: id, subpage, view }
      }
    })
}
