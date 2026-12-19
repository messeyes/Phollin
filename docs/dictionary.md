# Dicionário offline

## Fontes

O dicionário é gerado a partir de Wiktextract/kaikki.org:

- `pt-extract.jsonl.gz`
- `fr-extract.jsonl.gz`

Ambas as fontes são filtradas por `lang_code == "fr"`. Os dados gerados não são versionados no Git; o workflow de deploy os gera durante o build.

Crédito: Wiktionary e kaikki.org, CC BY-SA 4.0.

## Processamento

O script `scripts/build-dictionary.mjs` processa os arquivos JSONL em streaming:

- ignora linhas inválidas;
- normaliza palavras sem acentos para busca;
- usa as glossas em português de `pt-extract` (`senses[].glosses`) como traduções quando disponíveis;
- usa `fr-extract` para definições em francês, IPA, exemplos, formas flexionadas, sinônimos, antônimos, etimologia, categorias e marcas de registro;
- marca entradas com `familiar` ou `argot` para a tela de gírias;
- só atribui nível CEFR quando a fonte traz um nível explícito (A1–C2); nenhum nível é inventado;
- quando não há tradução em português, a UI mostra a definição em francês com rótulo explícito.

A saída do francês fica em `public/data/dictionary/fr/` durante o build; inglês e japonês são gerados por `scripts/build-language-dictionaries.mjs` em `public/data/dictionary/en/` e `public/data/dictionary/ja/` e contém:

- `manifest.json` com versão, contagem, tamanho total e SHA-256 de cada parte;
- arquivos pequenos separados pela primeira letra sem acento, por exemplo `a-001.json`, `b-001.json`;
- `slang.json` com entradas marcadas como `familiar`/`argot`;
- `index.json` com metadados resumidos.

O script imprime o tamanho total, grava o resumo no relatório do workflow e falha se a base gerada passar de 1 GB.

## Instalação local

A base não entra no precache do PWA. Na primeira abertura do dicionário, o app baixa o manifesto e as partes, verifica cada SHA-256 e grava tudo no IndexedDB:

- `dictionaryEntries`: uma linha por entrada;
- `dictionaryIndex`: índice por palavra, forma flexionada e tradução normalizada;
- `dictionaryMeta`: versão instalada, progresso de instalação, contagem, tamanho e gírias locais.

A instalação pode ser retomada: partes já gravadas e conferidas não são baixadas de novo. Uma nova versão do manifesto substitui a base anterior. Depois da instalação, a busca e a navegação inicial funcionam sem conexão.

## Busca

A busca local é por prefixo, sem acentos e sem diferenciar maiúsculas. Ela cobre:

- palavra em francês;
- formas flexionadas (uma forma encontrada leva ao lema);
- traduções em português disponíveis na entrada.

A tela abre com a primeira página da base instalada, sem exigir uma busca prévia. As sugestões vêm do mesmo índice local.

## Favoritos

Nada é favoritado automaticamente. Ao tocar na estrela de uma entrada do dicionário, o app salva explicitamente aquela palavra no vocabulário pessoal e em favoritos. Ao remover a estrela, a palavra sai dos favoritos e do vocabulário pessoal.

As exportações/importações do usuário não incluem a base do dicionário: ela é dado gerado e pode ser reinstalada pelo manifesto.

## Limites atuais

- A primeira instalação exige conexão e espaço livre suficiente no navegador (a base completa pode ocupar centenas de MB, abaixo do limite de publicação de 1 GB).
- A busca é por prefixo sobre palavra/formas/traduções, não por significado aproximado.
- Nem toda entrada tem tradução em português ou nível confiável; nesses casos o app mostra só o que a fonte fornece.
