import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/i18n'
import { $commandPaletteOpen, $commandPalettePage, $commandPaletteSeed } from '@/store/command-palette'
import { $globalNavCollapsed, $globalSettingsMenuOpen } from '@/store/global-nav'

import { PortalSettingsMenu } from './portal-settings-menu'

beforeAll(() => {
  // Radix's popover measures itself once mounted.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      disconnect() {}
      observe() {}
      unobserve() {}
    }
  )
})

beforeEach(() => {
  $globalSettingsMenuOpen.set(true)
  $globalNavCollapsed.set(false)
  $commandPaletteOpen.set(false)
  $commandPalettePage.set(null)
  $commandPaletteSeed.set(null)
})

afterEach(() => {
  cleanup()
  $globalSettingsMenuOpen.set(false)
  $commandPaletteOpen.set(false)
  $commandPalettePage.set(null)
  $commandPaletteSeed.set(null)
})

function renderMenu() {
  const view = render(
    <MemoryRouter initialEntries={['/']}>
      <I18nProvider configClient={null} initialLocale="en">
        <PortalSettingsMenu active={false} />
      </I18nProvider>
    </MemoryRouter>
  )

  // The menu closes itself on a route change (including the mount effect), so
  // open it through the real trigger.
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }))

  return view
}

describe('Settings menu search row', () => {
  it('is the first menu item and opens the settings palette on click', async () => {
    renderMenu()

    const items = await screen.findAllByRole('menuitem')
    const search = items[0]

    expect(search.getAttribute('aria-label')).toBe('Search settings')
    expect(search.textContent).toContain('Search settings…')

    fireEvent.click(search)

    expect($commandPaletteOpen.get()).toBe(true)
    expect($commandPalettePage.get()).toBe('settings')
    expect($globalSettingsMenuOpen.get()).toBe(false)
  })

  it('seeds the palette with the first typed character and closes the menu', async () => {
    renderMenu()

    const search = await screen.findByRole('menuitem', { name: 'Search settings' })

    fireEvent.keyDown(search, { key: 'm' })

    expect($commandPaletteOpen.get()).toBe(true)
    expect($commandPalettePage.get()).toBe('settings')
    expect($commandPaletteSeed.get()).toBe('m')
    expect($globalSettingsMenuOpen.get()).toBe(false)
  })

  it('moves across the whole menu with arrows and wraps', async () => {
    renderMenu()

    const items = await screen.findAllByRole('menuitem')

    items[0].focus()
    fireEvent.keyDown(items[0], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1])

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[0])

    fireEvent.keyDown(items[0], { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[items.length - 1])
  })

  it('closes on Escape', async () => {
    renderMenu()

    const search = await screen.findByRole('menuitem', { name: 'Search settings' })
    search.focus()
    fireEvent.keyDown(search, { key: 'Escape' })

    await waitFor(() => expect($globalSettingsMenuOpen.get()).toBe(false))
  })

  it('renders the same search row with the nav collapsed', async () => {
    $globalNavCollapsed.set(true)
    renderMenu()

    const search = await screen.findByRole('menuitem', { name: 'Search settings' })

    expect(search.textContent).toContain('Search settings…')
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy()
  })
})
