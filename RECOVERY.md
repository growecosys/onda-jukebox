# onda-jukebox-v2

Sites v2 (publicada conforme inventário) · acesso custom · cloudflare
Origem 20ae3e0f6ff5443908c6b9faf54d8b4d278ae358
Árvore 34afdccae83a04c1fd1f2ac51600ec349891b149
Destino pretendido growecosys/onda-jukebox (privado). Nenhum envio ao GitHub.

11 arquivos de origem verificados pelo hash de blob. 10 idênticos. Arquivos alterados ou omitidos no pacote portátil:

- .openai/hosting.json

O manifesto .openai/hosting.json mantém apenas bindings e opções portáteis. Sem vínculo ativo com a implantação original. Metadados originais em provenance.json. README de migração adaptado do arquivo Grow_Repository_READMEs.zip. O README original, quando existente, foi mantido.

## Validação local

Node 24.24.0 e npm 11.21.3. Dependências instaladas em cópia isolada e reutilizadas para a validação da cópia filtrada. Rede externa de aplicação não exercitada. Comandos verificados em ambiente de teste:

```sh
node --check dist/app.js
```

Chromium local, HTTP 200, 17 botões e nenhum erro de página. 

Site estático dist com Solidity, ABI e bytecode. Não há scripts de build ou suíte de contrato no commit. Nenhuma reprodução de música, conexão de carteira ou transação.

Sem bancos de produção, sessões reais, transações ou deploy. Serviços que confiam em cabeçalhos de identidade do Sites precisam de uma camada confiável de autenticação antes de exposição fora da plataforma. A visibilidade custom requer revisar a lista de colaboradores do destino privado. Este snapshot não constitui autorização de distribuição.
