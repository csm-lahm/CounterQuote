// The entry point, like Program.cs for the browser.
// index.html has one empty <div id="root">; this finds it and tells React to
// draw the <App /> component inside it. Everything else on screen comes from App.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  // StrictMode only matters in development: it runs some code twice on purpose
  // to surface bugs early. It does nothing in the production build.
  <StrictMode>
    <App />
  </StrictMode>,
)
