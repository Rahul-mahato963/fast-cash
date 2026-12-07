import { NextResponse, type NextRequest } from 'next/server'

type RateLimitRule = {
  limit: number
  methods?: string[]
  name: string
  windowMs: number
}

type RateLimitEntry = {
  count: number
  resetAt: number
}

const minute = 60 * 1000

const authRule: RateLimitRule = {
  limit: 8,
  methods: ['POST'],
  name: 'auth',
  windowMs: 15 * minute,
}

const uploadRule: RateLimitRule = {
  limit: 20,
  methods: ['POST', 'PATCH'],
  name: 'uploads',
  windowMs: 15 * minute,
}

const apiRule: RateLimitRule = {
  limit: 120,
  name: 'api',
  windowMs: minute,
}

const buckets = new Map<string, RateLimitEntry>()

const getClientIp = (request: NextRequest) => {
  const forwardedFor = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()

  return (
    forwardedFor ||
    request.headers.get('x-real-ip') ||
    request.headers.get('cf-connecting-ip') ||
    'unknown'
  )
}

const getRule = (request: NextRequest): RateLimitRule => {
  const { pathname } = request.nextUrl
  const method = request.method.toUpperCase()

  if (
    method === 'POST' &&
    (pathname === '/api/users/login' || pathname === '/api/users')
  ) {
    return authRule
  }

  if (pathname.startsWith('/api/media') || (method === 'PATCH' && pathname.startsWith('/api/repayments'))) {
    return uploadRule
  }

  return apiRule
}

const cleanupExpiredBuckets = (now: number) => {
  for (const [key, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(key)
    }
  }
}

const rateLimit = (request: NextRequest) => {
  if (request.method.toUpperCase() === 'OPTIONS') {
    return null
  }

  const now = Date.now()
  const rule = getRule(request)
  const method = request.method.toUpperCase()

  if (rule.methods && !rule.methods.includes(method)) {
    return null
  }

  cleanupExpiredBuckets(now)

  const ip = getClientIp(request)
  const key = `${rule.name}:${ip}:${method}:${request.nextUrl.pathname}`
  const entry = buckets.get(key)

  if (!entry || entry.resetAt <= now) {
    buckets.set(key, {
      count: 1,
      resetAt: now + rule.windowMs,
    })

    return null
  }

  entry.count += 1

  if (entry.count <= rule.limit) {
    return null
  }

  const retryAfterSeconds = Math.ceil((entry.resetAt - now) / 1000)

  return NextResponse.json(
    {
      error: 'Too many requests. Please try again later.',
    },
    {
      headers: {
        'Retry-After': String(retryAfterSeconds),
        'X-RateLimit-Limit': String(rule.limit),
        'X-RateLimit-Remaining': '0',
        'X-RateLimit-Reset': String(Math.ceil(entry.resetAt / 1000)),
      },
      status: 429,
    },
  )
}

export function proxy(request: NextRequest) {
  return rateLimit(request) || NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*'],
}
