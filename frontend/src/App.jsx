
import React from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomeScreen from './Home'

function App() {
  return (
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomeScreen />} />
          <Route path="/dashboard" element={<HomeScreen />} />
        </Routes>
      </BrowserRouter>
  )
}

export default App
