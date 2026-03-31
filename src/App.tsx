import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RoutesProvider } from './context/RoutesProvider'
import { EditRouteMetaRoute } from './pages/EditRouteMetaRoute'
import { Home } from './pages/Home'
import { RouteDetail } from './pages/RouteDetail'
import './App.css'

export default function App() {
  return (
    <RoutesProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/route/:routeId/edit" element={<EditRouteMetaRoute />} />
          <Route path="/route/new" element={<Navigate to="/route/new/edit" replace />} />
          <Route path="/route/:id" element={<RouteDetail />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </RoutesProvider>
  )
}
