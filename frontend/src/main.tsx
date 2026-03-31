import React from 'react'
import ReactDOM from 'react-dom/client'
import { createTheme, MantineProvider } from '@mantine/core'

import '@mantine/core/styles.css'
import '@mantine/tiptap/styles.css'
import 'mantine-datatable/styles.css'

import App from './App'
import './index.css'

const theme = createTheme({
  primaryColor: 'teal',
  fontFamily: '"Manrope", sans-serif',
  headings: {
    fontFamily: '"Space Grotesk", sans-serif',
  },
  defaultRadius: 'md',
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MantineProvider theme={theme}>
      <App />
    </MantineProvider>
  </React.StrictMode>,
)
