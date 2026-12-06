<?php

namespace Tests\Feature;

use App\Models\Cliente;
use App\Models\ClienteFila;
use App\Models\ClienteMesa;
use App\Models\Mesa;
use App\Models\Restaurante;
use App\Services\FilaService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * 'fila:cenario' monta o estado que a demonstração da fila precisa.
 *
 * ── Por que testar um comando de demonstração ──
 * Ele não serve a nenhum usuário final, mas IMPRIME um roteiro ("libere a mesa
 * de 8 e o grupo de 2 é preterido") e quem apresenta segue esse roteiro na
 * frente de uma banca. Se a conta dos tamanhos deixar de casar com a alocação
 * real, o texto vira mentira e só se descobre ao vivo — foi exatamente o que
 * aconteceu na primeira versão da conta, que escolhia a segunda maior mesa em
 * vez da mais comum.
 *
 * Por isso o teste não confere só "criou 4 entradas": ele SIMULA as três
 * liberações do roteiro e exige que a alocação faça o que o texto promete.
 */
class CenarioFilaCommandTest extends TestCase
{
    use RefreshDatabase;

    private Restaurante $restaurante;

    protected function setUp(): void
    {
        parent::setUp();

        $this->restaurante = Restaurante::factory()->comFilaAtiva()->create();

        // Salão da Cantina: três mesas de 4 (a capacidade comum), uma de 2, uma
        // de 6, uma de 8, mais uma bloqueada que deve ficar de fora.
        foreach ([[1, 4], [2, 6], [3, 4], [4, 4], [5, 2], [6, 8]] as [$numero, $capacidade]) {
            Mesa::factory()->for($this->restaurante)->create([
                'numero' => $numero,
                'capacidade' => $capacidade,
                'status' => 'livre',
            ]);
        }

        Mesa::factory()->for($this->restaurante)->create([
            'numero' => 7,
            'capacidade' => 4,
            'status' => Mesa::STATUS_BLOQUEADA,
        ]);

        Cliente::factory()->count(12)->create();
    }

    public function test_monta_salao_cheio_e_fila_de_espera_recente(): void
    {
        $this->rodarCenario();

        $this->assertSame(6, Mesa::where('restaurante_id', $this->restaurante->id)
            ->where('status', Mesa::STATUS_OCUPADA)->count());

        // A bloqueada não entra em operação: é decisão do restaurante.
        $this->assertSame(Mesa::STATUS_BLOQUEADA, Mesa::where('numero', 7)->value('status'));

        // Todo mundo sentado fez check-in: chamado sem check-in viraria no-show
        // em 15 min e o cenário se desmontaria sozinho durante a apresentação.
        $this->assertSame(6, ClienteMesa::where('status', 'em_andamento')->count());
        $this->assertSame(0, ClienteMesa::where('status', 'confirmada')->count());

        // Ninguém protegido: a fase de encaixe (#170) só alcança quem é recente.
        $esperando = $this->esperando();
        $this->assertCount(4, $esperando);
        $this->assertSame([2, 8, 5, 3], $esperando->pluck('qntd_pessoas')->all());
        $this->assertFalse($esperando->contains(fn (ClienteFila $e) => $e->protegida));
    }

    /**
     * O roteiro impresso, cena por cena. É isto que não pode quebrar em
     * silêncio.
     */
    public function test_as_tres_liberacoes_fazem_o_que_o_roteiro_promete(): void
    {
        $this->rodarCenario();

        // Cena 1 — vaga a mesa de 8. O grupo de 2 está na frente e CABE, mas
        // desperdiçaria 6 lugares; o de 8 enche. A fila não é FIFO cega.
        $this->liberar(capacidade: 8);
        $this->assertSame([2, 5, 3], $this->tamanhosEsperando(), 'o grupo de 8 devia ter sentado na mesa de 8');

        // Cena 2 — vaga uma de 4. Agora o grupo de 2 desperdiça só 2, dentro do
        // limite, e ninguém atrás encaixa melhor: ele senta.
        $this->liberar(capacidade: 4);
        $this->assertSame([5, 3], $this->tamanhosEsperando(), 'o grupo de 2 devia ter sentado na mesa de 4');

        // Cena 3 — vaga outra de 4. O grupo de 5 não cabe em mesa nenhuma
        // disponível, então é pulado e quem está atrás passa.
        $this->liberar(capacidade: 4);
        $this->assertSame([5], $this->tamanhosEsperando(), 'o grupo de 3 devia ter passado na frente do de 5');
    }

    /** Rodar de novo zera o relógio sem acumular sujeira do cenário anterior. */
    public function test_rodar_duas_vezes_reconstroi_o_mesmo_cenario(): void
    {
        $this->rodarCenario();
        $this->liberar(capacidade: 8);

        $this->rodarCenario();

        $this->assertSame([2, 8, 5, 3], $this->tamanhosEsperando());
        $this->assertSame(6, Mesa::where('restaurante_id', $this->restaurante->id)
            ->where('status', Mesa::STATUS_OCUPADA)->count());
        $this->assertSame(6, ClienteMesa::where('status', 'em_andamento')->count());
    }

    public function test_recusa_restaurante_com_a_fila_desligada(): void
    {
        $this->restaurante->update(['fila_ativa' => false]);

        $this->artisan('fila:cenario', ['--restaurante' => $this->restaurante->email])
            ->assertFailed();
    }

    public function test_recusa_restaurante_inexistente(): void
    {
        $this->artisan('fila:cenario', ['--restaurante' => 'ninguem@exemplo.test'])
            ->assertFailed();
    }

    // ───────────────────────── Helpers ─────────────────────────

    private function rodarCenario(): void
    {
        $this->artisan('fila:cenario', ['--restaurante' => $this->restaurante->email])
            ->assertSuccessful();
    }

    /**
     * Encerra a sessão de uma mesa daquela capacidade e manda a fila andar —
     * o mesmo efeito do painel liberando a mesa e concluindo a limpeza.
     */
    private function liberar(int $capacidade): void
    {
        $mesa = Mesa::where('restaurante_id', $this->restaurante->id)
            ->where('capacidade', $capacidade)
            ->where('status', Mesa::STATUS_OCUPADA)
            ->firstOrFail();

        ClienteMesa::where('mesa_id', $mesa->id)
            ->whereIn('status', ClienteMesa::STATUS_ATIVOS)
            ->update(['status' => 'liberada', 'horario_saida' => now()]);

        $mesa->update(['status' => Mesa::STATUS_LIVRE]);

        app(FilaService::class)->processarPromocoes((string) $this->restaurante->id);
    }

    /** @return \Illuminate\Support\Collection<int, ClienteFila> */
    private function esperando()
    {
        return ClienteFila::ativas()
            ->whereHas('fila', fn ($q) => $q->where('restaurante_id', $this->restaurante->id))
            ->orderBy('created_at')
            ->get();
    }

    /** @return list<int> */
    private function tamanhosEsperando(): array
    {
        return $this->esperando()->pluck('qntd_pessoas')->map(fn ($n) => (int) $n)->all();
    }
}
