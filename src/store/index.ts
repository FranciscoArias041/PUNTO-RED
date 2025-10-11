import { configureStore } from '@reduxjs/toolkit'
import authReducer from '@/features/auth/auth.slice'
import { paymentsApi } from '@/api/paymentsApi'

export const store = configureStore({
  reducer: { auth: authReducer, [paymentsApi.reducerPath]: paymentsApi.reducer },
  middleware: (gDM) => gDM().concat(paymentsApi.middleware)
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch