# Arquitetura e diagnóstico do Phollin

Documento de trabalho da refatoração incremental (strangler) do Phollin.
Ponto de retorno inicial: `a46a016397df5f254da397aea6274216d23c4fe0` (branch `main`).

## 1. Mapa do projeto (estado inicial)

- **Stack**: React 19, TypeScript estrito, Vite 8, Dexie/IndexedDB, Vitest, oxlint; PWA com `vite-plugin-pwa`.
- **Rotas** (`src/App.tsx`): `/overview`, `/flashcards`, `/dictionary`, `/listening`, `/slang`, `/favorites`, `/settings`, `/profile`; redirecionamentos legados.
- **Estado global**: `LanguageProvider` (`src/languages/LanguageContext.tsx`) guarda idioma ativo e preferências em `db.settings`; o restante é estado local por tela/hook.
- **Acesso a dados**: `src/data/db.ts` (Dexie v11), stores em `src/data/*-store.ts`/`src/data/*.ts`, `public/data/dictionary/<lang>/` (JSON offline), service worker gerado por `vite-plugin-pwa`, `fetch` em `dictionary-store.ts`.
- **Fluxos por tela**:
  - `OverviewScreen`: estatísticas, calendário mensal, filtro de ritmo, quiz/treino livre; busca eventos, preferências, progresso, dicionário e dados de plano diretamente.
  - `FlashcardsScreen`: seleção de nível, sessão de flashcards, avaliação e áudio; chama `vocabularyService`, `buildFreshWords`, `logReview` e `progress.record` diretamente.
  - `StudySession`: renderiza revisão/quiz/treino livre; calcula placar/percentual e grava `quizSessions` diretamente.
  - `DictionaryScreen`/`WiktionaryPanel`: busca offline, análise de texto, favoritos, instalação/remoção de pacote e áudio.
  - `ListeningScreen`/`SlangScreen`: CRUD local por idioma.
  - `FavoritesScreen`/`WordStudy`/`VocabularyList`: estudo de palavras pessoais/favoritas.
  - `ProfileScreen`/`SettingsScreen`: perfil, progresso por nível, configurações, pacotes de dicionário, exportação/importação.
- **Utilitários legados ainda presentes no início**: `src/screens/PlannerScreen.tsx`, `src/screens/TodayScreen.tsx` (não roteados), `src/dictionary/filter.ts` (usado apenas pelo próprio teste), funções de shard antigas em `src/dictionary/wiktionary.ts`, `levelProgress` em `src/planner/planner.ts` (usado apenas pela tela legada).

## 2. Problemas encontrados (arquivo:linha no estado inicial)

### Código morto / sem uso
- `src/screens/PlannerScreen.tsx:388` e `src/screens/TodayScreen.tsx:14`: componentes não importados por `App.tsx` nem por outra tela.
- `src/dictionary/filter.ts:19`: `filterVocabulary` só é importado por `src/dictionary/filter.test.ts`.
- `src/dictionary/wiktionary.ts:107-166`: `loadWiktionaryIndex`, `searchWiktionary`, `suggestWiktionary`, `loadWiktionarySlang` (fluxo antigo de shards) sem consumidor de produção.
- `src/planner/planner.ts:84`: `levelProgress` só usado pela tela legada; duplica a ideia de `countByLevel` da camada de vocabulário.
- Exports internos sem consumidor externo apontados por `knip` (`PERSONAL_SOURCE`, `LISTENING_SEEDED_KEY`, `PROGRESS_EXPORT_VERSION`, `USER_DATA_VERSION`, `toVocabularyItem`, `INITIAL_EASE`, `SESSION_GAP_MS`, `shuffle`, alias `useFrenchVoice`, tipos auxiliares etc.).
- Scripts: `scripts/vocabulary-counts.mjs` não é referenciado por `package.json`, workflow ou documentação.

### Duplicação
- Algoritmo Fisher-Yates duplicado em `src/study/selection.ts:3` e `src/study/session.ts:43`.
- `frenchText` em `src/study/session.ts:34` é apenas alias histórico de `targetText`.
- `TranslationLanguage` definido em `src/domain/vocabulary.ts:2` e novamente em `src/languages/config.ts:4`.
- Listas de níveis CEFR duplicadas entre `src/domain/vocabulary.ts:19` e `src/languages/config.ts:24`.

### Arquivos gigantes / responsabilidades misturadas
- `src/index.css`: 2619 linhas, com seletores de telas legadas e regras potencialmente sem uso.
- `src/data/dictionary-store.ts`: 770 linhas; mistura download/hash/retry, transações Dexie, estado global, validação e formatação.
- `src/screens/SettingsScreen.tsx`: 538 linhas; formulários, exportação/importação de dados, instalação PWA, preferências e pacotes de dicionário no mesmo arquivo.
- `src/screens/OverviewScreen.tsx`: 485 linhas; acesso direto a dados, cálculo de calendário/sequências, filtro de idioma, estatísticas e inicialização de prática.
- `src/data/user-data.ts`: 469 linhas; esquema de exportação, validação manual extensa e transação de importação.
- `src/study/StudySession.tsx`: 464 linhas; UI de revisão/quiz/treino livre, cálculo de placar, persistência de resultado e controle de fluxo.
- `src/screens/WiktionaryPanel.tsx`: 426 linhas; instalação, busca, renderização de cartões, favoritos, áudio e paginação.
- `src/screens/ProfileScreen.tsx` (363), `ListeningScreen.tsx` (350), `FlashcardsScreen.tsx` (317), `SlangScreen.tsx` (281), `DictionaryScreen.tsx` (276).
- `src/data/dictionary-store.ts` e `src/study/StudySession.tsx` concentram lógica de negócio fora de `domain`/`application`.

### Regra de dependência
- Não existe camada `application` nem `infrastructure`/`presentation` formalizadas.
- Telas importam diretamente `db`, stores, `fetch` indireto, `speechSynthesis` e serviços (`src/screens/FlashcardsScreen.tsx:8-25`, `OverviewScreen.tsx:14-50`, `StudySession.tsx:3-11`).
- `src/study/useFrenchVoice.ts:32-55` acessa `window.speechSynthesis`/`SpeechSynthesisUtterance` diretamente na UI.
- Não há verificação automática de dependências entre camadas.

### Clean Code
- Números mágicos em regras de negócio: `src/domain/review.ts:39,50,83,86` (ease 0.2/0.15/1.3, intervalo 1/3/4), `src/study/session.ts:24` (`0.5`, 3 distratores), `src/overview/overview.ts:4,90-92` (gap 30 min, faixas do heatmap), `src/data/flashcard-preferences.ts:34` (limite 100).
- Textos/idioma em `src/domain/vocabulary.ts:1` e `src/languages/config.ts` com constantes de níveis duplicadas.
- Tipagem: sem `any` encontrado; validações existem, mas concentradas em stores/arquivos grandes.
- Nomes ruins/abreviações: parâmetros genéricos `value`/`row` em validações extensas, `first/second/third/fourth` no overload de `getStudyWords` (`src/data/vocabulary-service.ts:129-140`).
- Comentários: praticamente ausentes; único comentário de infraestrutura em `src/data/dictionary-store.ts:352` (útil, explica o porquê).
- `src/domain/deck.ts` é um tipo de dados legado ainda mantido por `db.ts`/`user-data.ts` para compatibilidade do import/export; não remover sem migração de dados.

### Armazenamento e migração
- Chaves de configuração globais (`activeLanguage`, `translationLanguage`, `voiceSpeed`, `englishVoice`, `showRomaji`, `showFurigana`, `flashcardsPerSession`) e chaves prefixadas por idioma (`phollin:<lang>:...`) convivem em `db.settings`.
- `src/languages/migrate.ts` já copia dados legados do francês de forma idempotente; chaves antigas são preservadas.
- `src/data/db.ts` tem migrações v1-v11; qualquer mudança de chave/formato exige teste lendo dados antigos.

## 3. Rede de segurança inicial

- `npm run lint`: passa (apenas warnings de `only-export-components` e `set-state-in-effect`).
- `npm test`: 35 arquivos, 229 testes passando.
- `npm run build`: passa; bundle inicial `dist/assets/index-*.js` = 501.561 bytes (gzip 152.95 kB), CSS 35.993 bytes; assets totais 3.422.950 bytes (inclui fontes).
- Testes de caracterização existentes cobrem: seleção/sorteio (`selection.test.ts`), sessão e distratores (`session.test.ts`), placar (`quiz-score.test.ts`), agendamento (`domain/review.test.ts`), calendário e limites (`overview.test.ts`), busca/normalização (`dictionary-search.test.ts`, `wiktionary.test.ts`), vocabulário por idioma/nível (`vocabulary-service.test.ts`, `vocabulary-languages.test.ts`), migração legada (`migrate.test.ts`), banco (`db.test.ts`), export/import (`user-data.test.ts`), voz (`speech.test.ts`).
- Checklist manual (rodar antes/depois no preview `/Phollin/`): trocar idioma e recarregar; flashcards/quiz/treino livre em fr/en/ja e "Todos"; dicionário offline com DevTools Offline; calendário mensal e navegação de meses; perfil e nome; configurações e pacotes de dicionário; listening/slang/favoritos; tema claro/escuro; larguras 360/390/768/1366/1920/2560 sem rolagem horizontal.

## 4. Arquitetura alvo

```
src/
  domain/          Regras puras e tipos (sem React, Dexie, fetch, window)
    vocabulary/    entidades e níveis
    review/        agendamento SRS
    quiz/          placar
    study/         seleção, sessão, distratores
    study-rhythm/  calendário, sequências, limites de mês
    dictionary/    normalização e análise de texto
    language/      configuração de idiomas
    ports/         interfaces de repositórios/serviços
  application/     Casos de uso; dependem só de domain
    study/         iniciar/responder/finalizar sessão, progresso
    dictionary/    busca/instalação
    study-rhythm/  obter ritmo
    vocabulary/    contagem/estudo
  infrastructure/  Adaptadores: Dexie, fetch, speechSynthesis, service worker
    storage/       bancos e stores
    dictionary/    download offline e cache
    speech/        síntese de voz
  presentation/    Telas, componentes, hooks de UI, i18n e CSS
  app/             Composition root, rotas, providers
  shared/          Utilidades genéricas sem dependência de feature
```

**Regra de dependência**: `domain` não importa `application`, `infrastructure`, `presentation`, `app` nem `screens`/`data`; `application` não importa `infrastructure`/`presentation`/`app`/`screens`/`data`. A regra é verificada por `scripts/check-architecture.mjs`, executado dentro de `npm run lint`.

**Ordem de migração (strangler)**:
1. Diagnóstico e documentação (este arquivo).
2. Testes de caracterização e checklist manual.
3. Remoção de código/dependências/CSS sem uso, em commits pequenos.
4. Mover regras puras para `domain/` mantendo reexports temporários quando necessário; atualizar imports e testes.
5. Criar ports e casos de uso em `application/`; adaptar stores existentes para implementá-los; migrar uma tela por vez (flashcards, quiz/sessão, ritmo, dicionário) sem alterar comportamento.
6. Extrair adaptadores de infraestrutura e mover apresentação para `presentation/`; composition root em `app/`.
7. Aplicar Clean Code (constantes nomeadas, funções/componentes menores, DRY, tipagem), formatação e documentação final.

## 5. Decisões e riscos

- Refatoração não altera comportamento, dados do usuário nem visual; bugs encontrados serão apenas listados (ou corrigidos em commit `fix` separado, trivial e seguro).
- Chaves de armazenamento e migrações existentes são preservadas; qualquer mudança de formato terá teste de leitura de dados antigos.
- `src/data` e `src/screens` continuam funcionando durante a transição; nenhuma etapa deixa `main` quebrada.
- O bundle não pode crescer; remoções compensam qualquer código de composição adicionado.
