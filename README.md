# Phollin

PWA pessoal para estudar idiomas com repetição espaçada. Interface em português (pt-BR), dados locais no navegador (IndexedDB/Dexie), sem backend ou login.

Idiomas disponíveis: francês (CEFR A1–C2), inglês (CEFR A1–C2) e japonês (JLPT N5–N1, níveis estimados). Cada idioma tem pacote de dicionário offline próprio.

## Requisitos

- Node.js 24 ou compatível
- npm

## Comandos

```bash
npm install
npm run dev          # desenvolvimento
npm run lint         # oxlint + verificação de dependências entre camadas
npm test             # Vitest
npm run test:coverage # cobertura de src/domain e src/application
npm run build        # tsc -b && vite build
npm run preview      # serve dist/ em http://localhost:4173/Phollin/
```

O build usa o base path `/Phollin/`, então URLs locais ficam em `http://localhost:4173/Phollin/#/overview`.

## Teste de produção local

```bash
npm run build
npm run preview
```

Abra `http://localhost:4173/Phollin/` e verifique troca de idioma, flashcards/quiz, ritmo de estudo, dicionário offline, perfil e configurações.

## Estrutura

```
src/
  domain/          regras puras: vocabulário, idiomas, revisão SRS, seleção/sessão,
                   calendário, dicionário (normalização/análise), portas
  application/     casos de uso e contratos (ports.ts); depende só de domain
  infrastructure/  adaptadores: Dexie/IndexedDB, dicionário offline, voz, migração
  presentation/    React: telas, componentes, hooks, i18n, tema/CSS
  app/             composition root, providers, rotas com code splitting
scripts/           geradores dos dicionários (francês, inglês, japonês) e checagem de arquitetura
public/            ícones, manifest e dados gerados do dicionário (não versionados)
docs/              arquitetura e notas do dicionário
```

A regra de dependência é verificada no `npm run lint` por `scripts/check-architecture.mjs`: `domain` não importa `application`, `infrastructure`, `presentation` nem `app`; `application` não importa `infrastructure`, `presentation` nem `app`; nenhuma das duas usa React/Dexie/lucide.

Mais detalhes em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Dados e privacidade

- Progresso, favoritos, preferências, histórico, recursos de listening, gírias e sessões ficam no IndexedDB local (`phollin`).
- Chaves são separadas por idioma com o prefixo `phollin:<lang>:`. Dados antigos sem prefixo do francês são migrados na inicialização, preservando as chaves originais.
- Configurações globais: idioma ativo, idioma das traduções, voz, perfil/nome, cards por sessão.
- Exportação/importação de dados em Configurações gera um JSON com todos os dados do usuário (sem o pacote do dicionário, que pode ser reinstalado).

## Dicionários

Os pacotes ficam em `public/data/dictionary/<lang>/` durante o build e são baixados sob demanda para o IndexedDB. O service worker não guarda esses dados no precache.

```bash
node scripts/build-dictionary.mjs --out public/data/dictionary/fr
node scripts/build-language-dictionaries.mjs
```

O workflow `.github/workflows/deploy.yml` gera os três dicionários, roda lint/testes/build e publica no GitHub Pages em push para `main`.

Fontes e licenças: ver [CREDITS.md](CREDITS.md) e [NOTICE.md](NOTICE.md).

## Deploy

GitHub Pages, branch `main`, workflow `Deploy no GitHub Pages`, URL https://messeyes.github.io/Phollin/.
