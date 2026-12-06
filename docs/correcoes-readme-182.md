# Correções do README e dos `.env.example` — resposta à validação (#182)

**Projeto:** Deep-Dish — Projeto Integrador 4
**Responsável por estas correções:** João Guilherme Costa Pereira (desenvolvimento)
**Entrada:** [`validacao-readme-pi4.md`](validacao-readme-pi4.md), de Eduardo Gondim Marinho
**Data:** 06/12/2026
**Branch:** `develop`

## Por que este documento existe

A validação de instalação registrou as dificuldades de instalar o projeto num computador que não
estava preparado, e a seção 6 daquele documento encerra dizendo que **a correção dos arquivos de
configuração e do README fica com a equipe de desenvolvimento**. Este arquivo é essa contrapartida:
o que foi corrigido, onde, e o que foi deliberadamente deixado como está.

A separação é proposital. O documento de validação é o relato de quem testou e não deve ser
reescrito por quem desenvolveu; as mudanças ficam aqui e no próprio README.

## Os seis pedidos da seção 6, um a um

### 1. Colocar a configuração dos dois `.env` no mesmo passo da instalação Docker

**Feito.** O passo 2 de *Rodando Localmente > Com Docker* agora copia os dois arquivos:

```bash
cp deep-dish-backend/.env.example deep-dish-backend/.env
cp deep-dish-frontend/.env.example deep-dish-frontend/.env
```

Além da correção, o README passou a explicar **por que** o arquivo do frontend não é opcional: o
Vite lê `VITE_API_URL` no boot, e sem ele a página abre em branco com
`Cannot read properties of undefined (reading 'replace')` no console — o sintoma exato que apareceu
na validação. O texto diz também o que fazer se os containers já subiram antes
(`docker compose restart frontend`), porque o container do frontend não relê o `.env` sozinho.

### 2. Explicar a geração de `APP_KEY` e `JWT_SECRET` com `docker compose exec backend ...`

**Feito.** Os dois comandos deixaram de viver só na seção de variáveis de ambiente e passaram a ser
o passo 4 da sequência Docker, já com o prefixo do container:

```bash
docker compose exec backend php artisan key:generate
docker compose exec backend php artisan jwt:secret
```

A seção *Variáveis de Ambiente* mantém os comandos e acrescenta que, sem Docker, são os mesmos sem
o prefixo. A ordem dos passos também mudou: as chaves vêm **antes** do `migrate --seed`.

### 3. Substituir o placeholder de clone pela URL real e indicar a `develop`

**Feito.** O `git clone <YOUR_GIT_URL>` — resquício do scaffolding inicial do frontend — saiu:

```bash
git clone https://github.com/joaogpereira/deep-dish.git
cd deep-dish
git switch develop
```

### 4. Deixar mais claro como configurar e conferir Reverb e OpenRouter

**Feito**, em duas subseções novas de *Variáveis de Ambiente*.

Em **Tempo real (Laravel Reverb)**, o README agora nomeia a pegadinha que a validação não chegou a
encontrar porque usou os valores de exemplo: **o host é diferente para cada lado**. O backend
alcança o Reverb pelo nome do serviço Docker (`REVERB_HOST=reverb`) e o navegador pelo
`localhost` (`VITE_REVERB_HOST=localhost`); `REVERB_APP_KEY` e `VITE_REVERB_APP_KEY` têm de ser o
mesmo valor. O procedimento de conferência pedido na validação está escrito: `docker compose logs -f
reverb`, duas abas, `Connection Established` para cada uma, e um check-in numa ponta mudando a outra
tela sem F5. Também está dito que trocar `BROADCAST_CONNECTION` para `log` faz o sistema rodar sem
WebSocket, exigindo F5.

Em **Assistente de IA (OpenRouter)**, o README explica que a chave é individual, fica num `.env`
que é gitignored e **nunca entra no repositório** — nenhuma chave aparece em documentação, que era
a restrição do pedido. Está registrado que sem a chave nada quebra (só o assistente fica
indisponível), quais containers reler o `.env` depois de preencher, e um comando `tinker` que prova
a ida e volta sem abrir a interface.

### 5. Revisar a versão do Laravel e tirar qualquer indicação de FCM pronto

**Feito, nos dois pontos.**

- **Laravel:** o bloco de stack dizia `Laravel 11`; agora diz `Laravel 12`, de acordo com o
  `composer.json`. O `deep-dish-backend/README.md` tinha o mesmo erro (`Laravel + PHP 8.2`) e foi
  corrigido para `Laravel 12 + PHP 8.2`. Ele também afirmava que o banco era o Supabase, o que
  deixou de ser verdade quando o `postgres_test` local virou o padrão de desenvolvimento.
- **FCM:** a tabela de funcionalidades do cliente tinha uma linha `Notificações in-app | ✅ MVP`
  que não distinguia os dois casos. Agora são duas linhas:
  `Notificações in-app (com a tela aberta) | ✅ MVP` e
  `Notificações push (com o app fechado) | ❌ não implementado`. O roadmap deixou de listar
  "Notificações push" como item genérico e passou a dizer
  "Notificações push com o app fechado (hoje só in-app, via Reverb)". A nova seção do app Android
  encerra com um parágrafo dedicado à diferença entre as duas coisas. Por fim, o
  [`roadmap-ia.md`](roadmap-ia.md) — que é documento de planejamento, escrito no início do semestre,
  e por isso não foi reescrito — ganhou uma marca de status no ponto em que anunciava "push FCM"
  como parte do pacote do Capacitor.

### 6. Pedir que alguém rode o passo a passo de novo em outro ambiente limpo

**Pendente, e é o item que depende do time.** As correções acima não se verificam sozinhas: quem
as escreveu já tem o ambiente montado e não consegue reproduzir a dificuldade original. A
verificação precisa ser feita por outra pessoa, numa máquina sem o projeto, seguindo **apenas** a
sequência de *Com Docker (recomendado)* e sem pular para outras seções.

O critério é simples: a página do frontend precisa carregar com dados na primeira tentativa, sem
consultar nada além daquela sequência.

## O que foi além da lista

A validação também apontou, na seção 5, que a instalação e o funcionamento do **aplicativo Android
em aparelho físico** não foram testados. Investigando para documentar isso, ficou claro que o
README **não descrevia o build mobile de forma alguma** — o `npm run build:mobile` e o
`.env.mobile.example` existiam no repositório sem nenhuma explicação. Isso foi corrigido com uma
seção nova, *App Android (APK)*, que cobre:

- que o app é o mesmo build do React empacotado pelo Capacitor, sem telas duplicadas;
- que o Vite **grava** o valor de `VITE_API_URL` dentro do bundle no momento do build, e por isso
  trocar o `.env` depois não muda um APK já gerado;
- que `localhost`, dentro do celular, é o próprio celular — daí o `.env.mobile.local` com o IP da
  máquina que roda o backend;
- a consequência disso: **o APK só funciona na rede em que foi compilado**;
- os pré-requisitos (JDK 17, Android Studio, portas 8000 e 8081 liberadas no firewall) e os
  comandos de `gradlew` para instalar no aparelho.

A seção termina declarando o estado real: o projeto Android e o fluxo de build estão no
repositório, as telas foram validadas em celular **pelo navegador**, e o uso do APK em aparelho
físico **ainda não tem resultado registrado**. Esse é o item que falta para a entrega mobile
fechar, e continua anotado em [`registro-decisao-mobile-pi4.md`](registro-decisao-mobile-pi4.md).

Outros ajustes aproveitados na mesma passagem, todos de informação desatualizada:

| Arquivo | O que estava errado ou faltando |
|---|---|
| `README.md` | O bloco de infraestrutura falava de três serviços; o Compose sobe seis (frontend, backend, postgres_test, queue, scheduler, reverb). |
| `README.md` | A estrutura do projeto não mencionava `deep-dish-frontend/android/` nem a pasta `docs/`. |
| `README.md` | As tabelas de funcionalidades não tinham o QR da fila, a alocação automática de mesas, o ciclo de limpeza, o dashboard nem o assistente — tudo entregue no PI4. |
| `README.md` | O roadmap listava como pendentes o tempo real e o analytics, que foram entregues. |
| `deep-dish-backend/README.md` | Não citava `Services/`, `Events/`, `Console/Commands/`, `config/fila.php`, `config/assistente.php`, `channels.php` nem `console.php`. Ganhou também a lista de comandos do projeto e a explicação de como a suíte se protege do banco de desenvolvimento. |
| `deep-dish-frontend/README.md` | Não mencionava Capacitor, React Query, React Hook Form, Zod, Laravel Echo nem a pasta `hooks/`. Apontava `utils/`, que na prática é `lib/`. Ganhou a lista de scripts do `package.json`. |

## O que ficou de fora, e por quê

- **Os erros de Docker da seção 3.1 da validação** (disco cheio, `exec format error`, código 139)
  não geraram mudança. Como o próprio documento registra, são do ambiente local durante a
  instalação e não indicam defeito do projeto; o README já pede o Docker Desktop como
  pré-requisito e não tem como contornar falta de espaço em disco.
- **O `phpunit.xml` não foi tocado.** Ele define `<env>` sem `force="true"` de propósito, para que
  a CI possa vencer esses valores pelo bloco `env:` do workflow. Há um comentário no próprio
  arquivo avisando disso.
- **Os `.env.example` não mudaram.** Conferidos item por item contra os pedidos: o do backend já
  documenta Reverb (incluindo a diferença entre `REVERB_HOST` e `REVERB_SERVER_HOST`) e OpenRouter,
  com a chave em branco; o do frontend já traz as quatro variáveis `VITE_REVERB_*` comentadas. A
  lacuna não estava neles, e sim no README, que não levava ninguém até eles.

## Fontes

- [`validacao-readme-pi4.md`](validacao-readme-pi4.md) — o relato que originou estas correções
- [`registro-decisao-mobile-pi4.md`](registro-decisao-mobile-pi4.md) — decisão do Capacitor e o teste em aparelho físico pendente
- [Issue #182](https://github.com/joaogpereira/deep-dish/issues/182) — documentação de entrega do PI4
