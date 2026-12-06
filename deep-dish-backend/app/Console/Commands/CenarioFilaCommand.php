<?php

namespace App\Console\Commands;

use App\Models\Cliente;
use App\Models\ClienteFila;
use App\Models\ClienteMesa;
use App\Models\Fila;
use App\Models\Mesa;
use App\Models\Restaurante;
use App\Services\FilaService;
use Illuminate\Console\Command;
use Illuminate\Console\ConfirmableTrait;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Monta o cenário de demonstração da fila: salão cheio e gente esperando.
 *
 * ── Por que existe ──
 * Demonstrar a fila exige um estado que o sistema, funcionando bem, destrói: a
 * cada mesa liberada a fila anda, e em poucos minutos de teste não sobra nada
 * para mostrar. Antes isso era remontado à mão, num script solto; quem fosse
 * apresentar dependia de alguém ter esse script. Agora é um comando do projeto.
 *
 * ── A ordem dos grupos não é aleatória ──
 * A fila de espera é desenhada para que as primeiras liberações mostrem as duas
 * regras de alocação, nesta ordem:
 *
 *   1. Libere a mesa MAIOR  → o grupo pequeno da frente é preterido e o grupo
 *      grande de trás senta. É a #170: cabe, mas desperdiçaria lugares demais.
 *   2. Libere uma mesa média → o grupo pequeno finalmente senta.
 *   3. Libere outra média   → o grupo que não cabe é pulado e o de trás passa.
 *      É a #169.
 *
 * ── Validade ──
 * As entradas de espera nascem recentes de propósito. Passados
 * 'fila.espera_protegida_minutos' (padrão 20) elas viram protegidas, a fase de
 * encaixe deixa de alcançá-las e a cena 1 não acontece mais. Rodar o comando de
 * novo zera esse relógio.
 */
class CenarioFilaCommand extends Command
{
    use ConfirmableTrait;

    protected $signature = 'fila:cenario
        {--restaurante=fila@deepdish.test : E-mail ou UUID do restaurante}
        {--force : Roda fora de ambiente local}';

    protected $description = 'Monta o cenário de demonstração da fila: mesas ocupadas e fila de espera recente.';

    /**
     * Cliente que NÃO entra no cenário: é por ele que quem apresenta entra na
     * fila pelo celular. Se ele já estivesse enfileirado, 'enfileirar' recusaria
     * com "Você já está na fila deste restaurante".
     */
    private const CLIENTE_RESERVADO = 'rpadrao@example.net';

    public function handle(FilaService $fila): int
    {
        if (! $this->confirmToProceed()) {
            return self::FAILURE;
        }

        $restaurante = $this->resolverRestaurante();

        if (! $restaurante) {
            $this->error('Restaurante não encontrado: '.$this->option('restaurante'));

            return self::FAILURE;
        }

        if (! $restaurante->fila_ativa) {
            $this->error("A fila de {$restaurante->name} está desligada. Ligue 'fila_ativa' antes.");

            return self::FAILURE;
        }

        $this->components->info("Cenário de fila — {$restaurante->name}");

        $this->limpar($restaurante);

        $mesas = $this->mesasUtilizaveis($restaurante);

        if ($mesas->isEmpty()) {
            $this->error('Este restaurante não tem mesa utilizável (todas bloqueadas?).');

            return self::FAILURE;
        }

        $clientes = $this->clientesDisponiveis($mesas->count() + 4);

        if ($clientes->count() < $mesas->count() + 4) {
            $this->error('Clientes insuficientes no banco. Rode o seeder antes.');

            return self::FAILURE;
        }

        $ocupados = $this->encherOSalao($fila, $restaurante, $mesas, $clientes);
        $espera = $this->montarEspera($fila, $restaurante, $mesas, $clientes->slice($mesas->count())->values());

        $this->newLine();
        $this->components->twoColumnDetail('<fg=green>Mesas ocupadas</>', (string) $ocupados);
        $this->components->twoColumnDetail('<fg=green>Na fila</>', (string) count($espera['tamanhos']));
        $this->newLine();

        $maior = (int) $mesas->max('capacidade');
        $comum = $espera['comum'];
        [$pequeno, $grande, $semMesa, $medio] = $espera['tamanhos'];

        $this->line('  Para ver a alocação, libere nesta ordem (e conclua a limpeza de cada uma):');
        $this->line("    1. a mesa de {$maior} lugares → o grupo de {$pequeno} é preterido e o de {$grande} senta  <fg=gray>(#170)</>");
        $this->line("    2. uma mesa de {$comum}      → agora o grupo de {$pequeno} senta");
        $this->line("    3. outra mesa de {$comum}    → o de {$semMesa} é pulado e o de {$medio} passa  <fg=gray>(#169)</>");
        $this->newLine();
        $this->line('  <fg=yellow>Vale por '.config('fila.espera_protegida_minutos').' minutos</>: depois disso a espera vira protegida e a cena 1 não roda mais.');
        $this->line('  O cliente <options=bold>'.self::CLIENTE_RESERVADO.'</> ficou de fora, para entrar na fila pelo celular.');

        return self::SUCCESS;
    }

    /**
     * Devolve o restaurante ao ponto de partida: nenhuma reserva ativa, nenhuma
     * espera, todas as mesas livres.
     *
     * Mexe só no que é operação ao vivo. O histórico (origem = 'sintetico') é de
     * outro comando e fica intocado — apagá-lo aqui esvaziaria o dashboard.
     */
    private function limpar(Restaurante $restaurante): void
    {
        $mesaIds = Mesa::where('restaurante_id', $restaurante->id)->pluck('id');

        DB::transaction(function () use ($restaurante, $mesaIds) {
            ClienteMesa::whereIn('mesa_id', $mesaIds)
                ->whereIn('status', ClienteMesa::STATUS_ATIVOS)
                ->update(['status' => 'liberada', 'horario_saida' => now()]);

            ClienteFila::ativas()
                ->whereHas('fila', fn ($q) => $q->where('restaurante_id', $restaurante->id))
                ->update(['status_saida' => ClienteFila::STATUS_SAIDA_DESISTIU]);

            // Bloqueada continua bloqueada: é decisão do restaurante, não sujeira
            // de teste, e o cenário conta com ela fora de operação.
            Mesa::whereIn('id', $mesaIds)
                ->where('status', '!=', Mesa::STATUS_BLOQUEADA)
                ->update(['status' => Mesa::STATUS_LIVRE]);
        });
    }

    /**
     * Um grupo por mesa, do tamanho exato dela, para a promoção sentar todo
     * mundo sem ambiguidade — aqui não se quer demonstrar encaixe, só encher.
     * As chegadas são antigas: esta gente "já estava no salão".
     *
     * @param  \Illuminate\Support\Collection<int, Mesa>  $mesas
     * @param  \Illuminate\Support\Collection<int, Cliente>  $clientes
     */
    private function encherOSalao(FilaService $fila, Restaurante $restaurante, $mesas, $clientes): int
    {
        foreach ($mesas->values() as $i => $mesa) {
            $this->enfileirar($fila, $restaurante, $clientes[$i], (int) $mesa->capacidade, 90 - ($i * 5));
        }

        $fila->processarPromocoes((string) $restaurante->id);

        // Check-in de todos: um chamado sem check-in vira no-show em
        // 'fila.tolerancia_chamada_minutos' e o cenário se desmontaria sozinho
        // no meio da apresentação. Mesmo efeito de ReservaController::checkin.
        $reservas = ClienteMesa::with('mesa')
            ->whereIn('mesa_id', $mesas->pluck('id'))
            ->where('status', 'confirmada')
            ->get();

        foreach ($reservas as $reserva) {
            $reserva->update(['status' => 'em_andamento', 'horario_checkin' => now()]);
            $reserva->mesa?->update(['status' => Mesa::STATUS_OCUPADA]);
        }

        return $reservas->count();
    }

    /**
     * A fila de espera, toda recente. Os tamanhos saem das capacidades reais do
     * salão, então o cenário vale em qualquer restaurante:
     *
     *   - pequeno  : desperdiça muito na mesa MAIOR, mas cabe bem na COMUM →
     *                preterido na primeira, atendido na segunda (#170)
     *   - grande   : enche a maior → ganha a vez dela
     *   - sem-mesa : não cabe na comum → pulado (#169)
     *   - médio    : cabe na comum → passa na frente do sem-mesa
     *
     * A referência é a capacidade COMUM (a que mais se repete fora a maior), não
     * a segunda maior: é na mesa de todo dia que as liberações seguintes
     * acontecem, e foi aí que a primeira versão desta conta errou — escolheu a
     * segunda maior e o passo 2 deixou de fazer o que o texto prometia.
     *
     * @param  \Illuminate\Support\Collection<int, Mesa>  $mesas
     * @param  \Illuminate\Support\Collection<int, Cliente>  $clientes
     * @return array{tamanhos: list<int>, comum: int}
     */
    private function montarEspera(FilaService $fila, Restaurante $restaurante, $mesas, $clientes): array
    {
        $maior = (int) $mesas->max('capacidade');
        $comum = $this->capacidadeComum($mesas, $maior);

        $tamanhos = [
            max(1, $comum - 2),            // cabe na comum sem disputa, esbanja na maior
            $maior,                        // enche a maior
            min($maior, $comum + 1),       // não cabe na comum
            max(1, $comum - 1),            // cabe na comum
        ];

        foreach ($tamanhos as $i => $pessoas) {
            $this->enfileirar($fila, $restaurante, $clientes[$i], $pessoas, 4 - $i);
            $this->components->twoColumnDetail('  fila #'.($i + 1), "{$pessoas} pessoas");
        }

        return ['tamanhos' => $tamanhos, 'comum' => $comum];
    }

    /**
     * A capacidade que mais se repete entre as mesas, ignorando a maior.
     *
     * Empate fica com a menor, que é a que vaga mais vezes numa noite — é dela
     * que saem as liberações 2 e 3 do roteiro.
     *
     * @param  \Illuminate\Support\Collection<int, Mesa>  $mesas
     */
    private function capacidadeComum($mesas, int $maior): int
    {
        $candidatas = $mesas->where('capacidade', '<', $maior);

        if ($candidatas->isEmpty()) {
            // Salão de mesas todas iguais: não há "comum" diferente da maior.
            return $maior;
        }

        return (int) $candidatas
            ->countBy('capacidade')
            ->sortByDesc(fn (int $quantas, int $capacidade) => [$quantas, -$capacidade])
            ->keys()
            ->first();
    }

    private function enfileirar(FilaService $fila, Restaurante $restaurante, Cliente $cliente, int $pessoas, int $minutosAtras): void
    {
        $entrada = $fila->enfileirar(
            (string) $cliente->id,
            (string) $restaurante->id,
            Fila::janelaAtual()->format('Y-m-d H:i:s'),
            $pessoas,
        );

        // A ordem da fila sai de created_at, que o enfileirar() carimba com
        // 'agora'. Escalonar para trás torna a ordem determinística e faz a tela
        // mostrar espera de verdade em vez de "0 min" para todo mundo.
        ClienteFila::withoutTimestamps(fn () => $entrada
            ->forceFill(['created_at' => now()->subMinutes($minutosAtras)])
            ->saveQuietly());
    }

    /**
     * Aceita e-mail ou UUID.
     *
     * O 'uuid' antes do whereKey não é zelo: a coluna é uuid no Postgres, e
     * consultar com um texto qualquer levanta QueryException em vez de devolver
     * nada — um e-mail digitado errado viraria stack trace no lugar de
     * "restaurante não encontrado".
     */
    private function resolverRestaurante(): ?Restaurante
    {
        $chave = trim((string) $this->option('restaurante'));

        if (Str::isUuid($chave)) {
            return Restaurante::whereKey($chave)->first();
        }

        return Restaurante::where('email', $chave)->first();
    }

    /** @return \Illuminate\Support\Collection<int, Mesa> */
    private function mesasUtilizaveis(Restaurante $restaurante)
    {
        return Mesa::where('restaurante_id', $restaurante->id)
            ->where('status', '!=', Mesa::STATUS_BLOQUEADA)
            ->orderBy('capacidade')
            ->get();
    }

    /** @return \Illuminate\Support\Collection<int, Cliente> */
    private function clientesDisponiveis(int $quantos)
    {
        return Cliente::where('email', '!=', self::CLIENTE_RESERVADO)
            ->orderBy('created_at')
            ->limit($quantos)
            ->get();
    }
}
