import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { I18nProvider } from '@/i18n'
import { $commandPaletteOpen, $commandPalettePage, $commandPaletteSeed } from '@/store/command-palette'
import { $shellChoice } from '@/store/shell-variant'

import { KeybindSettings } from './keybind-settings'

const initialChoice = $shellChoice.get()

beforeEach(() => {
  $shellChoice.set(true)
  $commandPaletteOpen.set(false)
  $commandPalettePage.set(null)
  $commandPaletteSeed.set(null)
})

afterEach(() => {
  cleanup()
  $shellChoice.set(initialChoice)
  $commandPaletteOpen.set(false)
  $commandPalettePage.set(null)
  $commandPaletteSeed.set(null)
})

function renderPage() {
  return render(
    <I18nProvider configClient={null} initialLocale="en">
      <KeybindSettings />
    </I18nProvider>
  )
}

describe('Keyboard Shortcuts page search', () => {
  it('searches from the top of the page and matches the command palette row', () => {
    renderPage()

    const field = screen.getByPlaceholderText('Search shortcuts…')

    fireEvent.change(field, { target: { value: 'palette' } })

    expect(screen.getByText('Open command palette')).toBeTruthy()
    // Rows that do not match are not drawn while the query is active.
    expect(screen.queryByText('Open command center')).toBeNull()
  })

  it('offers the full settings search with the exact query when nothing matches', () => {
    renderPage()

    const field = screen.getByPlaceholderText('Search shortcuts…')

    fireEvent.change(field, { target: { value: 'zzzz' } })

    expect(screen.getByText('No settings match “zzzz”')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Search all settings/ }))

    expect($commandPaletteOpen.get()).toBe(true)
    expect($commandPalettePage.get()).toBe('settings')
    expect($commandPaletteSeed.get()).toBe('zzzz')
  })

  it('restores the page categories when the query is cleared', () => {
    renderPage()

    const field = screen.getByPlaceholderText('Search shortcuts…')

    fireEvent.change(field, { target: { value: 'palette' } })
    expect(screen.queryByText('Open settings')).toBeNull()

    fireEvent.change(field, { target: { value: '' } })

    expect(screen.getByText('Open settings')).toBeTruthy()
  })
})
