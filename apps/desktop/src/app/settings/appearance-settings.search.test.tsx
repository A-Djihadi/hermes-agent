// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { $commandPaletteOpen, $commandPalettePage, $commandPaletteSeed } from '@/store/command-palette'
import { $shellChoice } from '@/store/shell-variant'
import { ThemeProvider } from '@/themes/context'

import { AppearanceSettings } from './appearance-settings'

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

function renderPage(subpage: string) {
  return render(
    <MemoryRouter initialEntries={['/settings?tab=appearance']}>
      <QueryClientProvider client={new QueryClient()}>
        <ThemeProvider>
          <AppearanceSettings subpage={subpage} />
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>
  )
}

describe('Appearance page search', () => {
  it('searches every subpage and labels a hit with the page it lives on', () => {
    renderPage('typography')

    const field = screen.getByPlaceholderText('Search appearance…')

    fireEvent.change(field, { target: { value: 'backdrop' } })

    // The hit lives on Window & layout, not the Typography page being viewed.
    expect(screen.getByRole('heading', { name: 'Window & layout' })).toBeTruthy()
    expect(screen.getByText('Chat Backdrop')).toBeTruthy()
    expect(screen.queryByText('UI Scale')).toBeNull()
  })

  it('clearing the query restores the current subpage', () => {
    renderPage('typography')

    const field = screen.getByPlaceholderText('Search appearance…')

    fireEvent.change(field, { target: { value: 'backdrop' } })
    expect(screen.getByText('Chat Backdrop')).toBeTruthy()

    fireEvent.change(field, { target: { value: '' } })

    expect(screen.queryByText('Chat Backdrop')).toBeNull()
    expect(screen.getByText('UI Scale')).toBeTruthy()
  })

  it('hands the exact query to the full settings search when nothing matches', () => {
    renderPage('typography')

    const field = screen.getByPlaceholderText('Search appearance…')

    fireEvent.change(field, { target: { value: 'zzzz' } })

    expect(screen.getByText('No settings match “zzzz”')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Search all settings/ }))

    expect($commandPaletteOpen.get()).toBe(true)
    expect($commandPalettePage.get()).toBe('settings')
    expect($commandPaletteSeed.get()).toBe('zzzz')
  })
})
