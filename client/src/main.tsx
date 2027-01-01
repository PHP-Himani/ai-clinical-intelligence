/// <reference types="vite/client" />
import { createRoot } from 'react-dom/client'
import { App } from './app/App.tsx'
import './styles/style.css'

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<App development={import.meta.env.DEV} />)
