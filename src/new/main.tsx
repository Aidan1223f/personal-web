import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import './player.css'
import Page from './Page.tsx'
import { loadFirstSong } from './useSong.ts'

// Counts visits. The numbers are in the Analytics tab on Vercel.
inject()

const show = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)

loadFirstSong().then(show, show)
