# Deep Dish — Backend

API REST construída com **Laravel**, responsável por autenticação, reservas, fila de espera, mesas e funcionários.

---

## Estrutura principal

```
app/
 ├── Http/
 │    ├── Controllers/     # Controllers por domínio (Auth, Reservas, Mesa, Fila...)
 │    └── Middleware/      # JWT, versão do token, verificação de e-mail, throttle
 ├── Models/               # Eloquent models (Cliente, Restaurante, Mesa, Reserva...)
 ├── Services/             # Regras de domínio (FilaService, AnalyticsService, OpenRouterClient)
 ├── Events/               # Eventos transmitidos pelo Reverb (fila e operação do salão)
 ├── Console/Commands/     # Comandos artisan do projeto (ver abaixo)
 ├── Notifications/        # E-mails transacionais (verificação, redefinição de senha)
 └── Jobs/                 # Jobs assíncronos processados pelo worker
config/
 ├── fila.php              # Limites da alocação de mesas (desperdício, espera protegida)
 └── assistente.php        # Teto de tokens, histórico e trava do assistente
database/
 ├── migrations/           # Migrations do banco PostgreSQL
 └── seeders/
routes/
 ├── api.php               # Todas as rotas da API
 ├── channels.php          # Autorização dos canais privados do Reverb
 └── console.php           # Agendamento das rotinas (reservas:expirar, fila:expirar-chamados)
```

## Tecnologias

- Laravel 12 + PHP 8.2
- PostgreSQL — local no serviço `postgres_test` (dev e testes); Supabase em homologação
- JWT Auth (`php-open-source-saver/jwt-auth`), com dois guards: `api` (cliente) e `restaurante`
- Laravel Queue (driver `database`) + Queue Worker para e-mails assíncronos
- Laravel Reverb — WebSocket que atualiza as telas de cliente e restaurante sem F5
- Laravel Scheduler — expiração de reservas e de chamados da fila
- OpenRouter — modelo de linguagem do assistente do painel (chave por `.env`, individual)

Todas as chaves primárias são UUID.

## Worker de Filas

O worker processa e-mails de verificação de conta em background. É obrigatório para o fluxo de autenticação funcionar.

```bash
php artisan queue:work --tries=3 --sleep=3
```

Com Docker, ele sobe automaticamente — não é necessário rodar manualmente.

## Comandos do projeto

```bash
php artisan fila:cenario          # monta um cenário de fila para demonstração
php artisan historico:sintetico   # gera histórico de ~12 semanas para os gráficos
php artisan reservas:expirar      # roda à mão o que o scheduler faz a cada 5 min
php artisan fila:expirar-chamados # idem, o que roda a cada minuto
```

Com Docker, prefixe com `docker compose exec backend`.

## Testes

```bash
composer test     # ou: php artisan test
```

A suíte usa o banco `deepdish_test`, separado do `deepdish_dev` da aplicação. O
`tests/TestCase.php` recusa rodar contra qualquer host que não seja local e contra qualquer
banco cujo nome não termine em `_test` — é o que impede um `RefreshDatabase` de apagar o banco
de desenvolvimento ou o de homologação. Duas execuções simultâneas da suíte se atropelam
(ambas fazem `migrate:fresh`), então rode uma por vez.

## Como rodar

Veja as instruções completas (com e sem Docker) no [README da raiz do projeto](../README.md).