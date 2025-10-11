import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import { retry } from '@reduxjs/toolkit/query'
import { logout } from '@/features/auth/auth.slice'

export type CreatePaymentRequest = { externalId?: string; amount: number; description: string; dueDate: string; }
export type CreatePaymentResponse = { reference: string; paymentId: string; status: '01'|'02'|'03'|'04' }
export type GetPaymentResponse = { reference: string; paymentId: string; amount: number; description: string; dueDate: string; status: '01'|'02'|'03'|'04'; authorizationNumber?: string; paymentDate?: string }
export type SearchPaymentsQuery = { status: '01'|'02'|'03'|'04'; page: number; paginate: number; startCreationDate?: string; endCreationDate?: string; startPaymentDate?: string; endPaymentDate?: string }
export type SearchPaymentsResponse = { responseCode: string; responseMessage: string; total: number; page: number; size: number; items: GetPaymentResponse[] }
export type CancelPaymentRequest = { reference: string; status: '03'; updateDescription: string }
export type CancelPaymentResponse = { reference: string; status: '03' }

const rawBaseQuery = fetchBaseQuery({
  baseUrl: (import.meta.env.VITE_PHP_API_BASE || '/api/endpoints'),
})

const baseQueryWithGuards = retry(async (args, api, extra) => {
  const s: any = api.getState()
  const exp = s?.auth?.expiresAt
  if (exp && Date.now() > exp) {
    api.dispatch(logout())
    return { error: { status: 401, data: { message: 'Token expired' } } as any }
  }
  const res = await rawBaseQuery(args, api, extra)
  const st = (res as any)?.error?.status
  if (st === 401) api.dispatch(logout())
  if (typeof st === 'number' && st >= 500) throw (res as any).error
  return res
}, { maxRetries: 3 })

export const paymentsApi = createApi({
  reducerPath: 'paymentsApi',
  baseQuery: baseQueryWithGuards,
  tagTypes: ['Payment','Payments'],
  endpoints: (b) => ({
    createPayment: b.mutation<CreatePaymentResponse, CreatePaymentRequest>({
      query: (body) => ({ url: '/proxy_create_payment.php', method: 'POST', body }),
      invalidatesTags: ['Payments']
    }),
    getPayment: b.query<GetPaymentResponse, {reference:string; paymentId:string}>({
      query: (p) => ({ url: '/proxy_get_payment.php', method: 'POST', body: p }),
      transformResponse: (r: any) => r?.data, // <= agregado aquí
      providesTags: (r) => r ? [{ type:'Payment', id:r.reference }] : [],
    }),
    searchPayments: b.query<SearchPaymentsResponse, SearchPaymentsQuery>({
      query: (q) => ({ url: '/proxy_search_payments.php', method: 'POST', body: q }),
      providesTags: ['Payments'],
    }),
    // Enviar cancelación como x-www-form-urlencoded (evita que el hosting descarte el JSON)
    cancelPayment: b.mutation<CancelPaymentResponse, CancelPaymentRequest>({
      query: ({ reference, updateDescription }) => ({
        url: '/proxy_cancel_payment.php',
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ reference, updateDescription }).toString(),
      }),
      invalidatesTags: (r) => r ? [{ type:'Payment', id:r.reference }, 'Payments'] : ['Payments'],
    }),
  }),
})

export const { useCreatePaymentMutation, useGetPaymentQuery, useSearchPaymentsQuery, useCancelPaymentMutation } = paymentsApi
