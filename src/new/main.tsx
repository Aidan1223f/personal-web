import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './player.css'
import Page from './Page.tsx'
import { loadFirstSong } from './useSong.ts'

const show = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
)

loadFirstSong().then(show, show)
