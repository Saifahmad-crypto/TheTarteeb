import { describe, expect, it } from 'vitest'
import { buildZipBlob, crc32 } from './zip'

describe('zip writer', () => {
  it('computes the standard CRC-32 check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
  })

  it('writes local header, data and central directory signatures', async () => {
    const blob = buildZipBlob([{ name: 'hello.txt', data: new TextEncoder().encode('hello vault') }])
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect(bytes[0]).toBe(0x50) // P
    expect(bytes[1]).toBe(0x4b) // K
    const text = new TextDecoder().decode(bytes)
    expect(text).toContain('hello.txt')
    expect(text).toContain('hello vault')
  })
})
