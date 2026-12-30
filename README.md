<div align="center">

<br/>

```
██████╗ ███████╗███████╗██████╗     ██████╗ ██╗███████╗██╗  ██╗
██╔══██╗██╔════╝██╔════╝██╔══██╗    ██╔══██╗██║██╔════╝██║  ██║
██║  ██║█████╗  █████╗  ██████╔╝    ██║  ██║██║███████╗███████║
██║  ██║██╔══╝  ██╔══╝  ██╔═══╝     ██║  ██║██║╚════██║██╔══██║
██████╔╝███████╗███████╗██║         ██████╔╝██║███████║██║  ██║
╚═════╝ ╚══════╝╚══════╝╚═╝         ╚═════╝ ╚═╝╚══════╝╚═╝  ╚═╝
```

**Fila inteligente. Reservas sem fricção. Restaurantes no controle.**

[![CI](https://github.com/joaogpereira/deep-dish/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/joaogpereira/deep-dish/actions/workflows/ci.yml)

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Laravel](https://img.shields.io/badge/Laravel-12-FF2D20?style=flat-square&logo=laravel&logoColor=white)](https://laravel.com/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

</div>

---

## 📌 Sobre o Projeto

**Deep Dish** é uma plataforma digital de **fila inteligente e reserva de mesas** para restaurantes. O sistema organiza o fluxo de atendimento em tempo real, eliminando filas físicas desorganizadas e centralizando reservas em uma única interface — moderna, rápida e intuitiva.

> Uma experiência premium para restaurantes que valorizam organização, velocidade e sofisticação.

---

## ✨ Funcionalidades

### 👤 Área do Cliente
| Funcionalidade | Status |
|---|---|
| Busca de restaurantes | ✅ MVP |
| Entrada remota na fila | ✅ MVP |
| Reservas antecipadas | ✅ MVP |
| Acompanhamento da posição na fila | ✅ MVP |
| Cancelamento de fila / reserva | ✅ MVP |
| Entrada na fila por QR Code | ✅ MVP |
| Notificações in-app (com a tela aberta) | ✅ MVP |
| Notificações push (com o app fechado) | ❌ não implementado |

### 🍽️ Área do Restaurante (Admin)
| Funcionalidade | Status |
|---|---|
| Configuração do restaurante | ✅ MVP |
| Gerenciamento de mesas | ✅ MVP |
| Controle de fila em tempo real | ✅ MVP |
| Visualização de reservas do dia | ✅ MVP |
| Atualização manual de status | ✅ MVP |
| Gestão de funcionários | ✅ MVP |
| Alocação automática de mesas na fila | ✅ MVP |
| Ciclo de limpeza das mesas | ✅ MVP |
| Dashboard com histórico e gráficos | ✅ MVP |
| Assistente de IA sobre os dados do painel | ✅ MVP |

---

## 🛠️ Stack Tecnológica

```
Frontend
├── ⚡ Vite           — build ultrarrápido
├── ⚛️  React 18       — UI reativa e componentizada
├── 🟦 TypeScript     — tipagem estática e segurança
├── 🎨 Tailwind CSS   — estilização utilitária mobile-first
├── 🧩 shadcn/ui      — componentes acessíveis e customizáveis
├── 🔀 React Router   — navegação SPA com proteção de rotas
└── 📱 Capacitor      — empacota o mesmo build num app Android

Backend
├── 🐘 Laravel 12     — API REST
├── 🔐 JWT Auth       — stateless, dois guards (cliente e restaurante)
├── 🗃️  PostgreSQL     — banco de dados relacional
├── ⚙️  Queue Worker   — processamento assíncrono de e-mails
├── 📡 Laravel Reverb — WebSocket; as telas atualizam sem F5
├── ⏱️  Scheduler      — expiração de reservas e de chamados da fila
└── 🤖 OpenRouter     — modelo de linguagem do assistente do painel

Infraestrutura
└── 🐳 Docker Compose — seis serviços: frontend, backend, postgres_test,
                      queue, scheduler e reverb

Arquitetura
├── React SPA (navegador e app Android) → Laravel API REST → PostgreSQL
└── Reverb (WebSocket) → cliente e restaurante veem a mudança na hora
```

---

## 🗂️ Estrutura do Projeto

```
deep-dish/
├── deep-dish-frontend/   # SPA React (interface do cliente e do restaurante)
│    └── android/         # projeto Android gerado pelo Capacitor (ver App Android)
├── deep-dish-backend/    # API Laravel (autenticação, reservas, fila, mesas)
├── docs/                 # decisões de arquitetura e registros de validação
└── docker-compose.yml    # Orquestração dos serviços

deep-dish-frontend/src/
├── components/       # Componentes reutilizáveis
├── layouts/          # Layouts: público, cliente e admin
├── pages/            # Páginas da aplicação
├── routes/           # Configuração de rotas e guards
├── services/         # Camada de integração com a API
├── types/            # Tipagens TypeScript globais
└── utils/            # Funções auxiliares
```

---

## 🚀 Rodando Localmente

### 🐳 Com Docker (recomendado)

O jeito mais fácil de subir o projeto inteiro. Sobe o **frontend**, o **backend** e o **worker de filas** automaticamente — sem precisar instalar PHP, Composer ou configurar ambiente manualmente.

**Pré-requisito:** ter o [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado.

```bash
# 1. Clone o repositório e entre na branch de desenvolvimento
git clone https://github.com/joaogpereira/deep-dish.git
cd deep-dish
git switch develop

# 2. Configure as variáveis de ambiente — são DOIS arquivos, backend e frontend
cp deep-dish-backend/.env.example deep-dish-backend/.env
cp deep-dish-frontend/.env.example deep-dish-frontend/.env
# o frontend já funciona com os valores de exemplo, sem editar nada
# no backend, preencha SMTP (MAIL_*) se quiser receber os e-mails de verificação;
# o banco local já vem apontado e não precisa de senha sua

# 3. Suba os containers (em background; libera o terminal)
docker compose up --build -d

# 4. Gere as duas chaves obrigatórias — sem elas a API não responde
docker compose exec backend php artisan key:generate
docker compose exec backend php artisan jwt:secret

# 5. Crie as tabelas e o cenário de exemplo
docker compose exec backend php artisan migrate --seed
```

> **Os dois `.env` são do passo 2, não opcionais.** O frontend lê `VITE_API_URL` no boot do Vite.
> Sem o `deep-dish-frontend/.env` a página abre **em branco**, com
> `Cannot read properties of undefined (reading 'replace')` no console — foi exatamente o que
> travou a [validação de instalação em outra máquina](docs/validacao-readme-pi4.md). Se você já
> tinha subido os containers antes de criar o arquivo, rode `docker compose restart frontend`.

> Até o passo 5 rodar, o `queue` e o `reverb` reiniciam em loop com
> `relation "cache" does not exist` — é esperado, eles sobem sozinhos assim que as tabelas existem.

Após subir:
- **Frontend:** http://localhost:8080
- **Backend (API):** http://localhost:8000

> Na primeira execução o `composer install` e o `npm install` rodam automaticamente dentro dos containers. Pode levar alguns minutos.

**Banco de desenvolvimento:** o serviço `postgres_test` guarda dois bancos — `deepdish_dev` (o que
a aplicação usa) e `deepdish_test` (o da suíte). Os dois ficam no volume `postgres_test_data` e
**sobrevivem ao `docker compose down`**; para zerar tudo, `docker compose down -v`.

**Trocar para o Supabase (homologação):** no `deep-dish-backend/.env`, comente o bloco *Local* e
descomente o bloco *Supabase* (a senha fica no painel, em Settings > Database). Depois rode
`docker compose up -d` — **não** `docker compose restart`, que não relê o `.env` e deixa os
containers no banco antigo. Os testes não são afetados: sempre usam o `deepdish_test` local.

**Imagens dos restaurantes:** o banco guarda só o caminho do arquivo (`restaurantes/x.jpg`), e a
API devolve a URL pronta, montada pelo disco em `FILESYSTEM_DISK`. Local, o disco é `public`
(`storage/app/public`, servido pelo backend em `localhost:8000/storage`). Em homologação e
produção, é `supabase` — o Supabase Storage, pela API compatível com S3. Trocar é só o `.env`
(bloco *Imagens*), sem migrar dados nem mexer no frontend. O seed copia as fotos de
`database/seeders/imagens/` pelo mesmo disco, então funciona nos dois.

**Comandos úteis:**

```bash
docker compose logs -f        # ver logs em tempo real
docker compose ps             # status dos containers
docker compose down           # parar tudo
docker compose restart backend  # reiniciar um serviço
```

---

### 🛠️ Sem Docker (manual)

**Pré-requisitos:** Node.js `>= 18`, PHP `>= 8.2`, Composer

**Frontend:**

```bash
cd deep-dish-frontend
npm install
npm run dev
```

Disponível em **http://localhost:8080**

**Backend:**

```bash
cd deep-dish-backend
composer install
cp .env.example .env
php artisan serve
```

Disponível em **http://localhost:8000**

**Worker de filas** (obrigatório para envio de e-mails de verificação):

```bash
# dentro de deep-dish-backend/
php artisan queue:work --tries=3 --sleep=3
```

> Sem o worker ativo, e-mails de verificação de conta **não serão entregues**.

---

### Variáveis de Ambiente

Os dois `.env.example` são a referência: cada variável está comentada no próprio arquivo. O
resumo do que importa:

**Frontend** (`deep-dish-frontend/.env`) — copiar o exemplo basta para rodar local:

```env
VITE_API_URL=http://localhost:8000/api
VITE_REVERB_APP_KEY=localkey      # tem de bater com REVERB_APP_KEY do backend
VITE_REVERB_HOST=localhost        # visto do NAVEGADOR, não o nome do serviço Docker
VITE_REVERB_PORT=8081
VITE_REVERB_SCHEME=http
```

**Backend** (`deep-dish-backend/.env`) — copiar o exemplo e gerar as duas chaves:

```bash
docker compose exec backend php artisan key:generate   # APP_KEY
docker compose exec backend php artisan jwt:secret     # JWT_SECRET
```

Sem Docker, os mesmos comandos sem o prefixo, de dentro de `deep-dish-backend/`.

#### Tempo real (Laravel Reverb)

O Compose já sobe o serviço `reverb` com as credenciais de exemplo. O ponto que costuma
confundir é que **o host é diferente para cada lado**: o backend alcança o Reverb pelo nome do
serviço (`REVERB_HOST=reverb`), e o navegador pelo `localhost` (`VITE_REVERB_HOST=localhost`).
`REVERB_APP_KEY` e `VITE_REVERB_APP_KEY` precisam ser o mesmo valor.

Para conferir se a conexão está de pé:

```bash
docker compose logs -f reverb
```

Abra o painel do restaurante em uma aba e a tela do cliente em outra; o log do Reverb mostra
`Connection Established` para cada aba. Faça um check-in de uma ponta — a outra tela muda sem
F5. Se o log não registrar a conexão, é a `VITE_REVERB_*` do frontend que está errada (e o
frontend só relê o `.env` se o container for reiniciado).

Se preferir rodar sem WebSocket, troque `BROADCAST_CONNECTION=reverb` por `log` no `.env` do
backend: o sistema continua funcionando, só exige F5 para ver a mudança.

#### Assistente de IA (OpenRouter)

A tela do assistente no painel depende de uma chave do [OpenRouter](https://openrouter.ai) que
**cada pessoa cria e põe no seu próprio `.env`** — o arquivo é gitignored e a chave nunca entra
no repositório:

```env
OPENROUTER_API_KEY=            # criada em openrouter.ai > API keys
OPENROUTER_MODEL=              # obrigatório; não tem padrão
```

Modelos com sufixo `:free` no catálogo do OpenRouter atendem para desenvolvimento e demo, e
suportam o tool-calling que o assistente usa. O limite do plano gratuito é de 50 requisições por
dia sem crédito comprado; `OPENROUTER_MODELS_FALLBACK` aceita uma lista separada por vírgula para
o caso de o modelo principal recusar.

**Sem a chave, nada quebra:** o restante do painel segue normal e só o assistente responde que
está indisponível. Depois de preencher, reinicie quem lê o `.env`:

```bash
docker compose restart backend queue scheduler
```

Para provar a ida e volta sem abrir a interface:

```bash
docker compose exec backend php artisan tinker --execute="
  \$r = app(App\Services\OpenRouterClient::class)->conversar([
    ['role' => 'user', 'content' => 'Responda apenas: ok'],
  ]);
  echo \$r->ok ? \$r->texto : 'FALHA: '.\$r->erro;
"
```

---

## 📱 App Android (APK)

O app Android **não é um segundo frontend**: é o mesmo build do React empacotado pelo
[Capacitor](https://capacitorjs.com/) numa WebView nativa. Não há código de tela duplicado — o
que você vê no navegador é o que aparece no app. O projeto gerado fica em
`deep-dish-frontend/android/` e o empacotamento é configurado em `capacitor.config.ts`
(`appId: com.deepdish.app`).

O app é **voltado ao cliente**. O painel do restaurante continua sendo usado pelo navegador — a
decisão e seus motivos estão em [`docs/registro-decisao-mobile-pi4.md`](docs/registro-decisao-mobile-pi4.md).

### O detalhe que mais pega: o endereço da API fica gravado no APK

O Vite **substitui** cada `import.meta.env.VITE_*` pelo valor literal durante o build. Ou seja,
o endereço do backend não é lido quando o app abre: ele é escrito dentro do JavaScript no momento
em que o APK é gerado. Trocar o `.env` depois **não muda um APK já construído** — é preciso
construir de novo.

E `localhost`, dentro do celular, é o próprio celular. Um APK compilado com
`VITE_API_URL=http://localhost:8000/api` não acha o backend. Por isso o build mobile usa um
arquivo separado, com o **IP da máquina que roda o backend na rede atual**:

```bash
cd deep-dish-frontend
cp .env.mobile.example .env.mobile.local
# edite as duas linhas com o seu IP (Windows: ipconfig -> "Endereço IPv4")
```

```env
VITE_API_URL=http://192.168.0.10:8000/api
VITE_REVERB_HOST=192.168.0.10
```

`.env.mobile.local` é gitignored e só sobrescreve o que muda no celular; o resto vem do `.env`.
A consequência prática é que **o APK só funciona na rede em que foi compilado** — trocar de
Wi-Fi para 4G, ou levar o celular para outro lugar, muda o IP da máquina e o app perde a API.
Para uma demonstração fora de casa, o caminho é um backend com endereço público (ver *Roadmap*)
ou gerar o APK já na rede onde ele vai ser apresentado.

### Gerando o APK

**Pré-requisitos:** Node.js `>= 18`, **JDK 21** e o [Android Studio](https://developer.android.com/studio)
(que traz o SDK, o `adb` e o emulador). O backend precisa estar rodando e acessível pelo IP
escolhido — o Compose já publica as portas em `0.0.0.0`, mas o firewall do Windows costuma pedir
liberação das portas 8000 e 8081 na primeira vez.

> **JDK 21, não 17.** O Capacitor 8 compila com `source release 21`; com o JDK 17 a build morre em
> `:capacitor-android:compileDebugJavaWithJavac` com `invalid source release: 21`. Se o seu
> `java -version` responde 17, aponte o Gradle para um JDK 21 sem mexer no PATH:
>
> ```bash
> JAVA_HOME=/caminho/do/jdk-21 ./gradlew assembleDebug
> ```
>
> Para não repetir isso a cada build, coloque `org.gradle.java.home` no **seu**
> `~/.gradle/gradle.properties` — nunca no `gradle.properties` do repositório, que é versionado e
> o caminho muda de máquina para máquina.

> **Caminho com acento.** O Android Gradle Plugin recusa projetos cujo caminho tenha caracteres
> não-ASCII, e o `gradle.properties` do repositório já traz `android.overridePathCheck=true` por
> causa disso. O aviso é histórico: foi verificado que o `aapt2` compila normalmente. Se você
> esbarrar em erro obscuro de `aapt2` ou do NDK, a causa provável é essa, e a saída é clonar o
> repositório num caminho sem acento.

Falta ainda um arquivo que o Android Studio cria sozinho ao abrir o projeto, e que é gitignored
porque o caminho muda de máquina para máquina — se você não vai usar o Android Studio, crie à mão
`deep-dish-frontend/android/local.properties`:

```properties
sdk.dir=C\:\\Users\\SEU_USUARIO\\AppData\\Local\\Android\\Sdk
```

```bash
cd deep-dish-frontend
npm install
npm run build:mobile      # vite build --mode mobile && cap sync android
```

O `build:mobile` gera o `dist` com as variáveis de `.env.mobile.local` e copia tudo para o
projeto Android. Depois, com o celular ligado por USB e a depuração USB ativa:

```bash
cd android
./gradlew installDebug          # Windows: .\gradlew.bat installDebug
```

Ou abra `deep-dish-frontend/android` no Android Studio e use *Run*. Para gerar o arquivo `.apk`
e instalar à mão:

```bash
./gradlew assembleDebug
# sai em android/app/build/outputs/apk/debug/app-debug.apk
```

> **Estado atual (30/12/2026):** o APK **compila, instala, abre e fala com a API** — validado em
> emulador Android 13, com login real e consulta ao backend. O registro completo, incluindo os
> dois bloqueios de build que precisaram ser resolvidos, está em
> [`docs/validacao-apk-android.md`](docs/validacao-apk-android.md).
>
> **Ainda não foi testado em aparelho físico.** Emulador prova a build e a integração; não prova
> rolagem, teclado e botão voltar em hardware real — que é exatamente o que os gatilhos da decisão
> React Native pedem avaliar. Esse item segue aberto em
> [`docs/registro-decisao-mobile-pi4.md`](docs/registro-decisao-mobile-pi4.md).

### Notificações: o que o app faz e o que não faz

As notificações do Deep Dish são **in-app**, transportadas pelo Reverb por WebSocket. Elas chegam
quando a tela está aberta e conectada. **Não há push** (FCM ou equivalente): com o app fechado ou
em segundo plano sem conexão, a pessoa não é avisada — precisa abrir o app para ver que sua vez
chegou. Isso está registrado na [issue #182](https://github.com/joaogpereira/deep-dish/issues/182)
e aparece como item aberto no *Roadmap*.

---

## ✅ Integração Contínua

Todo Pull Request para `develop` ou `main` dispara automaticamente o workflow
[`.github/workflows/ci.yml`](.github/workflows/ci.yml), com dois jobs em paralelo:

| Job | O que verifica |
|---|---|
| **Backend** (PHP 8.2) | Formatação com Pint · migrations em banco virgem · testes PHPUnit |
| **Frontend** (Node 20) | ESLint · checagem de tipos · Vitest · build de produção |

O job de backend sobe um **PostgreSQL 16 efêmero** como *service container* — criado e destruído a
cada execução, sem nunca encostar no banco compartilhado do time.

### Reproduzindo localmente

Rode antes de abrir o PR; os seis comandos precisam passar:

```bash
# backend
cd deep-dish-backend
./vendor/bin/pint --test      # formatação (sem --test, ele corrige)
composer test                 # PHPUnit

# frontend
cd ../deep-dish-frontend
npm run lint                  # ESLint
npx tsc --noEmit              # tipos — o build NÃO checa isso
npm test                      # Vitest
npm run build                 # build de produção
```

> **Por que `npx tsc --noEmit` existe:** o `npm run build` usa esbuild, que *apaga* as anotações de
> tipo sem verificá-las. Sem esse comando, nenhum erro de tipo é detectado antes de chegar no
> navegador.

Os testes rodam em **PostgreSQL tanto na sua máquina quanto na CI** — o `phpunit.xml` já aponta
por padrão para um banco de teste local, o mesmo que o job de backend da CI usa
(`deepdish_test`, usuário `postgres`, senha `secret`). Isso existe porque parte do SQL do projeto
usa sintaxe específica do Postgres (`interval '1 hour'`, `ALTER COLUMN ... SET/DROP DEFAULT`) que
SQLite não entende — testar em Postgres local evita descobrir isso só na CI.

**Suba o banco** (serviço `postgres_test` do `docker-compose.yml`, na raiz do repo — se o stack
inteiro já estiver de pé, ele já está rodando):

```bash
docker compose up -d postgres_test
```

**Rode os testes a partir do host** (sua máquina, não de dentro de um container) — não precisa
passar nenhuma variável `DB_*` na mão, o `phpunit.xml` já resolve para `127.0.0.1:5433/deepdish_test`:

```bash
cd deep-dish-backend
composer test                 # ou: php artisan test
```

O `deepdish_test` mora no mesmo container que o `deepdish_dev`, mas o `RefreshDatabase` só limpa
o `deepdish_test` — o seu cenário de desenvolvimento não é tocado.

> ⚠️ `tests/TestCase.php` tem uma trava de segurança em três camadas, conferida antes de
> `RefreshDatabase` rodar: (1) aborta se o host for o Supabase compartilhado do time; (2) só aceita
> hosts da allowlist (`127.0.0.1`, `localhost` ou `postgres_test`); (3) só aceita bancos cujo nome
> termina em `_test`. A camada 3 existe porque, **de dentro de um container**, o `DB_*` do `.env`
> vence o `phpunit.xml` e a suíte cairia no `deepdish_dev`. O projeto não tem staging nem backup do
> Supabase, então isso é intencional e não deve ser enfraquecido para "rodar mais fácil".

---

## ⚙️ Worker de Filas

O sistema utiliza um **worker de filas** para processar tarefas assíncronas em background — principalmente o **envio de e-mails de verificação de conta**.

Quando um usuário se cadastra ou faz login sem ter verificado o e-mail, o sistema enfileira o disparo do e-mail em vez de enviar na hora. O worker fica rodando em paralelo e processa essa fila continuamente.

- **Com Docker:** o worker sobe automaticamente como o serviço `queue` — nenhum comando extra necessário.
- **Sem Docker:** é preciso rodar `php artisan queue:work` manualmente.

---

## ⏱️ Tarefas Agendadas

O backend tem rotinas que precisam rodar sozinhas, definidas em `deep-dish-backend/routes/console.php`:

- `reservas:expirar` (a cada 5 min) — expira reservas sem check-in e sessões encerradas pelo fechamento.
- `fila:expirar-chamados` (a cada minuto) — quem foi chamado da fila para a mesa e não fez check-in dentro da tolerância (`FILA_TOLERANCIA_CHAMADA_MINUTOS`, padrão 15) vira `expirado`, e a mesa vai para o próximo.

- **Com Docker:** sobem automaticamente no serviço `scheduler`.
- **Sem Docker:** é preciso rodar `php artisan schedule:work` manualmente.

---

## 🔐 Controle de Acesso

O sistema possui proteção de rotas por perfil de usuário via token **JWT**:

| Perfil | Acesso |
|---|---|
| `Cliente` | Área do cliente — fila e reservas |
| `Restaurante` | Painel admin do restaurante |

---

## 🎨 Identidade Visual

O design foi construído com base na **psicologia das cores** aplicada ao setor alimentar:

| Cor | Significado | Uso |
|---|---|---|
| 🔴 Vermelho | Energia, fome, urgência | Botões primários e CTAs |
| ⚫ Preto | Sofisticação, luxo | Headers, contrastes premium |
| 🟤 Marrom / Bege | Conforto, rústico sofisticado | Backgrounds e áreas de conteúdo |

> ⚠️ **Roxo é intencionalmente evitado** — pesquisas indicam associação negativa no contexto alimentar.

---

## 📈 Roadmap

- [x] MVP com fluxo completo cliente e restaurante
- [x] Integração com API Laravel (JWT, reservas, fila, mesas, funcionários)
- [x] Verificação de e-mail com worker de filas
- [x] Configuração Docker para onboarding simplificado
- [x] Atualizações em tempo real via WebSockets (Laravel Reverb)
- [x] Alocação automática de mesas na fila, com encaixe e espera protegida
- [x] Analytics para restaurantes (dashboard, histórico e assistente de IA)
- [x] App Android empacotado com Capacitor
- [ ] Notificações push com o app fechado (hoje só in-app, via Reverb)
- [ ] Backend hospedado com endereço público (hoje o APK depende do IP da rede local)
- [ ] Sistema de pagamento integrado
- [ ] Controle avançado de capacidade por turno
- [ ] Juntar mesas para acomodar grupos grandes

---

## 📎 Links

- 🎨 [Pitch Deck no Canva](https://www.canva.com/design/DAHDZnOSuv4/Id21tAfjwMEOS-4B5mpf_w/edit)

---

## 👥 Time

| Nome | Papel |
|---|---|
| Brenda Regis Batista Bandeira | Analista de Requisitos / UX |
| Eduardo Gondim Marinho | Analista de Requisitos / UX |
| Eduardo Serra Pierre Vidal | Desenvolvedor Full Stack  |
| João Guilherme Costa Pereira | Desenvolvedor Full Stack / Scrum Master |
| João Pedro Vieira de Oliveira | Desenvolvedor Full Stack |
| Arthur Cavalcante Neves | Desenvolvedor Full Stack / UI-UX |

---

<div align="center">

**Deep Dish** — Feito com ☕ e muito cuidado pelos integrantes do time.

</div>
