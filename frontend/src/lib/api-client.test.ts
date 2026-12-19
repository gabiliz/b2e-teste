import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiJson } from './api-client'

afterEach(() => vi.unstubAllGlobals())

const problemJson = { 'Content-Type': 'application/problem+json' }

function respondWith(response: Response) {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(response))
}

async function requestError() {
  const error = await apiJson('/api/products').catch((e: unknown) => e)
  expect(error).toBeInstanceOf(ApiError)
  return error as ApiError
}

describe('apiJson', () => {
  it('turns a validation ProblemDetails into a Portuguese message', async () => {
    const body = { title: 'Dados inválidos.', errors: { price: ['O valor deve ser maior que zero.'] } }
    respondWith(new Response(JSON.stringify(body), { status: 400, headers: problemJson }))

    const error = await requestError()

    expect(error.status).toBe(400)
    expect(error.message).toBe('O valor deve ser maior que zero.')
  })

  it('falls back to a generic message when the error body is not JSON', async () => {
    respondWith(new Response('<html>Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }))

    const error = await requestError()

    expect(error.status).toBe(502)
    expect(error.message).toMatch(/O servidor encontrou um erro/)
  })

  it('falls back to a generic message when the JSON body is malformed', async () => {
    respondWith(new Response('{"title": "Dados', { status: 400, headers: problemJson }))

    const error = await requestError()

    expect(error.message).toBe('Não foi possível concluir a operação (erro 400).')
  })

  it('turns a network failure into a clear message (status 0)', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await requestError()

    expect(error.status).toBe(0)
    expect(error.message).toMatch(/Não foi possível conectar à API/)
  })
})
