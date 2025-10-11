import React from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'

export default function ProtectedRoute() {
  const location = useLocation()
  // Autenticación mínima: token en Redux o (fallback) en localStorage
  const token = useSelector((s: any) => s?.auth?.token) || localStorage.getItem('token')

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }
  return <Outlet />
}
