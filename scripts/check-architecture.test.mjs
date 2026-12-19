import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const script = new URL('./check-architecture.mjs', import.meta.url).pathname

function runWith(files) {
  const root = mkdtempSync(join(tmpdir(), 'phollin-arch-'))
  try {
    for (const [path, content] of Object.entries(files)) {
      const full = join(root, path)
      mkdirSync(join(full, '..'), { recursive: true })
      writeFileSync(full, content)
    }
    return spawnSync(process.execPath, [script], {
      env: { ...process.env, PHOLLIN_ARCH_ROOT: root },
      encoding: 'utf8',
    })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

describe('verificação de arquitetura', () => {
  test('aceita dependências para dentro entre camadas', () => {
    const result = runWith({
      'src/application/use.ts': "import { x } from '../domain/x'\nexport const y = x\n",
      'src/domain/x.ts': 'export const x = 1\n',
    })
    expect(result.status).toBe(0)
  })

  test('falha quando domain importa application ou infrastructure', () => {
    const result = runWith({
      'src/domain/x.ts': "import { y } from '../application/y'\nexport const x = y\n",
      'src/application/y.ts': 'export const y = 1\n',
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('camada domain importa application')
  })

  test('falha quando application importa infrastructure ou pacote externo', () => {
    const result = runWith({
      'src/application/y.ts': "import { db } from '../infrastructure/db'\nimport { useState } from 'react'\nexport const y = [db, useState]\n",
      'src/infrastructure/db.ts': 'export const db = 1\n',
    })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('camada application importa infrastructure')
    expect(result.stderr).toContain("pacote externo proibido 'react'")
  })
})
