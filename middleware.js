import { next } from '@vercel/functions'
import { gate } from './auth.js'
export const config = { runtime: 'nodejs', matcher: '/(.*)' }
export default async function middleware(request){
 const response=await gate(request)
 return response||next()
}
