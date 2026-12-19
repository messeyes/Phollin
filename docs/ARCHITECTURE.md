# Arquitetura do Phollin

Documento atualizado após a refatoração incremental iniciada em `a46a016`.
O objetivo foi remover código sem uso, separar camadas e aplicar regras de Clean Code sem alterar comportamento, dados do usuário ou visual.

## Camadas

```
src/
  domain/          tipos e regras puras, sem React/Dexie/fetch/window
    language/      configuração de idiomas (fr/en/ja) e níveis
    study/         seleção Fisher-Yates/priorização, sessão/distratores, placar
    study-plan/    plano/forecast
    study-rhythm/  calendário mensal, sequências, níveis de intensidade
    dictionary/    normalização de busca, análise de texto
    review.ts      agendamento SRS/intervalos
    vocabulary.ts  entidade VocabularyItem, níveis e traduções
    wiktionary.ts  formato único de palavra do dicionário
    custom-word.ts criação de palavra pessoal
    profile.ts     iniciais do perfil
    ports/         (contratos em application/ports.ts)
  application/     casos de uso e contratos; depende só de domain
    ports.ts       interfaces de repositórios e serviços externos
    use-cases/     study, study-rhythm, profile, dictionary, library,
                   preferences, user-data, speech
    application.ts composição dos casos de uso
  infrastructure/  adaptadores concretos
    storage/       Dexie v11, stores por domínio, dicionário (download/hash/retry),
                   migração do francês legado, exportação/importação
    speech/        speechSynthesis (vozes BCP-47, voiceschanged)
    adapters/      implementação de application/ports usando os stores
  presentation/    React e UI
    screens/       telas + subcomponentes de tela
    study/         StudySession e componentes de sessão
    hooks/         hooks que consomem os serviços via contexto
    language/      provider do idioma ativo + hook useLanguage
    planner/       usePlanner
    layout/        AppShell
    i18n/          textos pt-BR
    styles/        tema claro/escuro e componentes
  app/             composition root
    container.ts   instancia adaptadores e aplicação uma vez
    ServicesContext.tsx / useServices.ts  injeção do AppServices
    App.tsx        providers, HashRouter e rotas lazy
```

### Regra de dependência

- `domain` não pode importar `application`, `infrastructure`, `presentation` ou `app`.
- `application` não pode importar `infrastructure`, `presentation` ou `app`.
- `domain` e `application` não podem importar pacotes de UI/armazenamento (`react`, `react-dom`, `react-router-dom`, `dexie`, `lucide-react`).

A regra é checada por `scripts/check-architecture.mjs`, executado em `npm run lint`, e testada com fixtures em `scripts/check-architecture.test.mjs`.

### Fluxo de uma ação

1. A tela/hook React (`presentation`) chama um método de `useServices()` ou um hook de dados.
2. O caso de uso em `application/use-cases` aplica regra de domínio e chama portas (`AppPorts`).
3. O adaptador em `infrastructure/adapters/create-adapters.ts` traduz a porta para Dexie, dicionário offline, speechSynthesis etc.
4. `app/container.ts` é o único ponto que liga adaptadores e aplicação.

Exemplo: avaliar um flashcard em `FlashcardsScreen` chama `useProgress().record`, que agenda a revisão via `domain/review.ts` e delega ao caso de uso `study.recordReview`, que persiste progresso e registra o evento de revisão pelas portas.

## Como adicionar um caso de uso

1. Defina a regra pura em `src/domain/` e cubra com teste unitário.
2. Se precisar de dados externos, declare uma porta em `src/application/ports.ts` (grupo de adaptadores em `AppPorts`).
3. Implemente o caso de uso em `src/application/use-cases/` usando apenas portas e domínio.
4. Registre-o em `src/application/application.ts`.
5. Implemente a porta em `src/infrastructure/adapters/create-adapters.ts`.
6. Exponha na tela via `useServices()`/hook de apresentação. Rode `npm run lint`, `npm test`, `npm run build`.

## Como adicionar um idioma

1. Adicione o código em `LanguageCode` (`src/domain/vocabulary.ts`) e em `src/domain/language/config.ts` com níveis, BCP-47, camadas de tradução e suporte a leitura/romanização.
2. Adicione os dados do idioma em `public/data/dictionary/<lang>/` via script em `scripts/` (formato único: id, idioma, termo, leitura/romanização, glossários, nível, POS, exemplo, tags).
3. Inclua o pacote em `scripts/build-language-dictionaries.mjs` e no workflow de deploy.
4. Ajuste se necessário os testes de configuração e vocabulário (`vocabulary-service`, `dictionary-search`, `normalize`).
5. Verifique na UI: seletor de idioma, níveis, downloads/remoção de pacote, busca, flashcards/quiz, ritmo e perfil.

## Armazenamento

- Dexie v11 (`src/infrastructure/storage/db.ts`) com stores `progress`, `customWords`, `favorites`, `settings`, `studyDays`, `decks`, `reviewEvents`, `listeningResources`, `slangEntries`, `dictionaryEntries`, `dictionaryStageEntries`, `dictionaryIndex`, `dictionaryMeta`, `quizSessions`.
- Chaves por idioma: `phollin:<lang>:...` (nível de flashcards, palavras vistas por contexto, pacote do dicionário).
- Chaves globais: idioma ativo, preferências de voz/tradução, cards por sessão, perfil/nome, `firstUseAt`, plano.
- `migrateLegacyLanguageData()` é idempotente: copia dados legados do francês para `phollin:fr:*` sem apagar os originais. `storage-legacy.test.ts` cobre leitura das chaves antigas.
- Exportação/importação v1 aceita arquivos antigos sem campos novos; a extração dos parsers está em `user-data-parsers.ts`.

## Testes e verificação

- `npm test`: testes de domínio, casos de uso com portas falsas, adaptadores/stores, migração, busca/normalização, export/import e checagem de arquitetura.
- `npm run test:coverage`: cobertura de `src/domain` e `src/application` (meta ≥80%).
- Checklist manual no build de produção (`npm run build && npm run preview` em `/Phollin/`): trocar idioma e recarregar; flashcards/quiz/treino livre em fr/en/ja e Todos; dicionário offline; calendário mensal e limites; perfil/nome; configurações/pacotes; listening/slang/favoritos; tema claro/escuro; larguras 360–2560 sem rolagem horizontal.

## Diagnóstico inicial e limpeza

- Removidos: telas legadas não roteadas (`PlannerScreen`, `TodayScreen`), filtro de vocabulário sem uso e seu teste, funções antigas de busca em shards, serialização de progresso sem uso, script de contagem, exports sem uso, CSS sem uso.
- Regras puras foram movidas de `src/study`, `src/overview`, `src/planner`, `src/dictionary` e `src/languages` para `src/domain`.
- Constantes de negócio nomeadas (SRS, distratores, faixas do heatmap, limite de flashcards); Fisher-Yates unificado em `domain/study/selection.ts`; alias `frenchText` removido; listas de níveis/tradução unificadas.
- Arquivos grandes divididos em componentes/parsers/adaptadores (Settings, Overview, StudySession, WiktionaryPanel, Profile, Listening, Slang, Dictionary, user-data, dictionary-store).
- Telas carregadas com `React.lazy` + `Suspense`: bundle inicial caiu de ~501 kB para ~437 kB (gzip ~139 kB).

### Possíveis bugs observados (não alterados para preservar comportamento)

- `profileInitials` ainda usa `'FR'` como fallback para qualquer idioma quando não há nome.
- A análise de texto do dicionário (`analyzeFrenchText`) só está habilitada para francês; inglês/japonês mostram aviso.
- Conversão de possíveis `console.error` de instalação permanece como log de diagnóstico.
