# Créditos e licenças

## Francês
- Dicionário: Wiktionary via extrações Kaikki (`fr-extract`, `pt-extract`), CC BY-SA 4.0.
- Níveis CEFR: seed do projeto (`scripts/cefr-levels.json`).

## Inglês
- Seed curado do projeto (`scripts/seeds/en.json`), com glossários de referência baseados em Wiktionary/Wiktionary em inglês; dados gerados sob CC BY-SA 4.0.
- Níveis CEFR: organização do projeto (A1–C2).
- Traduções em português: automáticas (`pt_origem: automatica`), geradas no seed; revisar antes de uso pedagógico formal.

## Japonês
- Seed curado do projeto (`scripts/seeds/ja.json`), com leitura kana e romanização; glossários de referência baseados em JMdict/Wiktionary; dados gerados sob CC BY-SA 4.0.
- Níveis JLPT: estimativas do projeto inspiradas em listas públicas (Tanos/Jonathan Waller e afins); não existe lista oficial do JLPT. O app exibe aviso de estimativa.
- Traduções em português: automáticas (`pt_origem: automatica`), geradas no seed; revisar antes de uso pedagógico formal.
- Frases de prática (lacuna): Tatoeba (https://tatoeba.org), CC BY 2.0 FR; autoria e ID de cada frase são exibidos na tela. Frases filtradas pelo seed do app e por nível; níveis com menos de 5 frases (N1, 2 frases) ficam sem prática em vez de conteúdo inventado.

## Traços de kana e kanji
- KanjiVG (https://kanjivg.tagaini.net/), © 2009-2026 Ulrich Apel, licenciado sob Creative Commons Attribution-ShareAlike 3.0 (CC BY-SA 3.0).
- Os caminhos SVG por caractere em `public/data/japanese/strokes/` são dados derivados do KanjiVG, mantidos sob a mesma licença CC BY-SA 3.0, com ordem de traços japonesa.
- Cobertura gerada: 2211 kanji (N5–N1) e 142 kana de traço único; as 66 combinações com ゃゅょ não têm dados próprios e o botão "Escrever" fica oculto nelas.

## Fontes tipográficas
- Figtree e Noto Sans JP via `@fontsource`, SIL Open Font License 1.1; carregadas localmente (sem CDN).

## Pronúncia
- Síntese de voz nativa do navegador (`speechSynthesis`), sem serviço externo.

## Suposições registradas
- Os dicionários de inglês e japonês são seeds enxutos (20 palavras por nível) para funcionamento offline e testes; a cobertura pode ser ampliada nos arquivos `scripts/seeds/`.
- Para inglês e japonês, os glossários em inglês são definições curtas em inglês; os glossários em português são traduções automáticas marcadas como tal.
