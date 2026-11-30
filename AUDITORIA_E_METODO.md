# Dados e critérios do painel

Atualização de 30/11/2026. Matrículas são a soma de Cursando da Escolarização, sem identificadores individuais. Não representam uma verificação de pessoas únicas.

## Regras

- Tempo integral: Turno igual a Integral, após normalização de acentos e caixa.
- Linhas com Cursando igual a zero não entram nos indicadores, contagens ou capacidade. Valores vazios e não inteiros são rejeitados.
- Turmas: par INEP + código da turma, contado uma vez por total ou etapa. Uma turma multisseriada pode aparecer em várias séries. Os totais de turmas por série não são somáveis.
- EPT: classificação pelo campo Etapa de Ensino, nos tipos Ensino Médio Integrado e Ensino Médio Concomitante Intercomplementar. A série distribui a oferta por ano. EPT é parte do total do Ensino Médio, não deve ser somado novamente.
- Escolas com turma integral: ao menos uma turma integral com matrícula positiva. A coluna Oferta de turnos informa se a unidade também tem outros turnos; não é uma certificação oficial de ETI integral/parcial. O percentual integral da escola considera todas as matrículas, inclusive EJA e noite.
- Percentual da rede: matrículas integrais / todas as matrículas de Escolarização, inclusive EJA e unidades especiais. Não comparar automaticamente com o indicador oficial do PNE.
- Alternativa: apenas a etapa Jornada Ampliada compõe o indicador de Jornada. Esporte e turmas técnicas espelho não são somados à Escolarização ou ao tempo integral.
- Capacidade, vagas e ocupação: valores por linha informados no SGE; não foi assumida uma regra de capacidade física das multisseriadas sem confirmação da origem. Há casos de Cursando acima da capacidade, mantidos e sinalizados na ocupação.

## Histórico

O total de 19/02/2026 foi ajustado de 24.918 para 24.218 pela soma das etapas (102 + 13.017 + 11.099). O valor original e a justificativa permanecem nos dados. Não foi possível reconferir a planilha original desse dia; o ajuste é de consistência interna, não uma nova extração do SGE. O máximo da série passa a ser 24.626 em 09/02/2026.

Os pontos anteriores a 30/11 mantêm a metodologia antiga de contagem de turmas por linhas, pois não se recalcularam as extrações antigas. Matrículas e turmas são validadas antes da publicação: total = EF1 + EF2 + EM, e EPT não pode superar EM. O gráfico usa datas proporcionais, escala de valores iniciada em zero, cores por fonte e traços para intervalos acima de 45 dias. Pontos próximos têm todos os valores na tabela e no título acessível do ponto.

## Reprodução

Os arquivos em dados/ contêm registros agregados por escola/turma/série, sem dados nominais. CSV usa separador ponto e vírgula, codificação UTF-8; JSON usa o mesmo cabeçalho e matriz de valores.

Na raiz do repositório, com Node.js instalado:

```sh
node scripts/gerar-dados.cjs index.html dados/2026-11-30-escolarizacao.json dados/2026-11-30-alternativa.json 2026-11-30 saida.json
```

O script reproduz o JSON de indicadores embutido no painel usando o cadastro e histórico contidos em index.html. A planilha cadastral fixa é preservada nas importações, com correspondência por INEP ou nome e município. As bases e o manifesto registram os nomes dos arquivos da extração atual. Os nomes de arquivos das extrações antigas não foram inventados.

O atualizador local do proprietário não é publicado, pois inclui a interface de gestão. O cálculo auditável e as fontes agregadas atuais estão publicados. Alterações relativas a capacidade, denominadores oficiais do PNE e eventual contagem de Esporte no Censo dependem de confirmação na origem.
