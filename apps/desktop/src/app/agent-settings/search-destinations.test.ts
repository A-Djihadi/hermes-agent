import { describe, expect, it } from 'vitest'

import { en } from '@/i18n/en'

import { agentSettingsPageHref, agentSettingsSearchDestinations } from './search-destinations'

describe('agent settings in the settings palette', () => {
  const destinations = agentSettingsSearchDestinations(en, 'en')

  it('labels each page with the agent it belongs to', () => {
    const labels = destinations.map(entry => entry.label)

    expect(labels).toContain('Agent · Instructions')
    expect(labels).toContain('Agent · Model')
    expect(labels).toContain('Agent · Memory')
  })

  it('makes the model page findable by its everyday name', () => {
    const model = destinations.find(entry => entry.id === 'model')

    expect(model?.keywords).toContain('ai model')
    expect(model?.keywords).toContain('llm')
  })

  it('opens the section on the active agent’s own settings page', () => {
    const href = agentSettingsPageHref({ connectionId: 'srv-1', profile: 'scout' }, 'memory')
    const params = new URLSearchParams(href.split('?')[1])

    expect(params.get('agentProfile')).toBe('scout')
    expect(params.get('connection')).toBe('srv-1')
    expect(params.get('panel')).toBe('settings')
    expect(params.get('tab')).toBe('config:memory')
  })

  it('routes non-config pages through their agent tab', () => {
    const href = agentSettingsPageHref({ profile: 'scout' }, 'instructions')
    const params = new URLSearchParams(href.split('?')[1])

    expect(params.get('tab')).toBe('agent:instructions')
  })
})
