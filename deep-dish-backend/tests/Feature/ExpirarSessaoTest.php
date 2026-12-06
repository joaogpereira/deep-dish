<?php

namespace Tests\Feature;

use App\Models\ClienteMesa;
use App\Models\Mesa;
use App\Models\Restaurante;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

/**
 * Expiração da sessão em andamento: 'reservas:expirar' encerra quem fez
 * check-in e ficou na mesa muito além do fechamento do restaurante.
 *
 * ── Por que este arquivo existe ──
 * O 'horario_fechamento' guarda RELÓGIO DE PAREDE ("21:00" é 21h em São Paulo),
 * mas o app e o banco rodam em UTC. A expiração montava o datetime de fechamento
 * sem dizer o fuso, então "21:00" virava 21:00 UTC = 18:00 BRT: com a folga de
 * 60 min, o corte efetivo caía às 19h BRT. Qualquer check-in da noite expirava
 * no ciclo seguinte — e o ciclo é curto, porque a listagem do painel também
 * dispara a expiração. Na prática o cliente sentava e era despejado em segundos.
 *
 * Os testes fixam o relógio em instantes UTC de propósito: é onde o bug vivia, e
 * um teste escrito em horário local esconderia exatamente a confusão que causou
 * o defeito.
 */
class ExpirarSessaoTest extends TestCase
{
    use RefreshDatabase;

    private Restaurante $restaurante;

    private Mesa $mesa;

    protected function setUp(): void
    {
        parent::setUp();

        // Fecha às 21:00 em São Paulo, que é 00:00 UTC do dia seguinte.
        $this->restaurante = Restaurante::factory()->create([
            'horario_abertura' => '12:00',
            'horario_fechamento' => '21:00',
        ]);

        $this->mesa = Mesa::factory()->for($this->restaurante)->create([
            'capacidade' => 4,
            'status' => 'ocupada',
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    /** O caso real que quebrou: check-in às 20:58 BRT, conferido um minuto depois. */
    public function test_check_in_da_noite_nao_expira_no_minuto_seguinte(): void
    {
        // 23:58 UTC = 20:58 em São Paulo, dois minutos antes de fechar.
        $reserva = $this->sessaoComCheckInEm('2026-12-03 23:58:48');

        $this->emPontoDe('2026-12-03 23:59:48');
        $this->artisan('reservas:expirar')->assertSuccessful();

        $this->assertSame('em_andamento', $reserva->fresh()->status);
        $this->assertNull($reserva->fresh()->horario_saida);
        $this->assertSame('ocupada', $this->mesa->fresh()->status);
    }

    /** Dentro da folga de 60 min depois do fechamento, a mesa é do cliente. */
    public function test_dentro_da_folga_pos_fechamento_nao_expira(): void
    {
        $reserva = $this->sessaoComCheckInEm('2026-12-03 23:30:00'); // 20:30 BRT

        // 00:30 UTC = 21:30 BRT: meia hora depois de fechar, dentro da folga.
        $this->emPontoDe('2026-12-04 00:30:00');
        $this->artisan('reservas:expirar')->assertSuccessful();

        $this->assertSame('em_andamento', $reserva->fresh()->status);
    }

    /** Passada a folga, expira mesmo — a regra continua existindo. */
    public function test_passada_a_folga_a_sessao_expira_e_libera_a_mesa(): void
    {
        $reserva = $this->sessaoComCheckInEm('2026-12-03 23:30:00'); // 20:30 BRT

        // 01:30 UTC = 22:30 BRT: fechou 21:00, folga até 22:00.
        $this->emPontoDe('2026-12-04 01:30:00');
        $this->artisan('reservas:expirar')->assertSuccessful();

        $this->assertSame('expirada', $reserva->fresh()->status);
        $this->assertNotNull($reserva->fresh()->horario_saida);
    }

    /**
     * Fechamento depois da meia-noite: "02:00" é do dia seguinte ao check-in.
     * Com o fuso errado essa conta também saía torta.
     */
    public function test_restaurante_que_fecha_de_madrugada_conta_o_dia_seguinte(): void
    {
        $this->restaurante->update(['horario_abertura' => '18:00', 'horario_fechamento' => '02:00']);

        $reserva = $this->sessaoComCheckInEm('2026-12-04 02:00:00'); // 23:00 BRT do dia 03

        // 04:00 UTC = 01:00 BRT do dia 04: ainda aberto.
        $this->emPontoDe('2026-12-04 04:00:00');
        $this->artisan('reservas:expirar')->assertSuccessful();
        $this->assertSame('em_andamento', $reserva->fresh()->status);

        // 06:30 UTC = 03:30 BRT: fechou 02:00, folga até 03:00.
        $this->emPontoDe('2026-12-04 06:30:00');
        $this->artisan('reservas:expirar')->assertSuccessful();
        $this->assertSame('expirada', $reserva->fresh()->status);
    }

    /** Sem fechamento configurado vale o teto de 12 horas, que não depende de fuso. */
    public function test_sem_horario_de_fechamento_usa_o_teto_de_doze_horas(): void
    {
        $this->restaurante->update(['horario_abertura' => null, 'horario_fechamento' => null]);

        $reserva = $this->sessaoComCheckInEm('2026-12-03 23:00:00');

        $this->emPontoDe('2026-12-04 10:00:00'); // 11 h depois
        $this->artisan('reservas:expirar')->assertSuccessful();
        $this->assertSame('em_andamento', $reserva->fresh()->status);

        $this->emPontoDe('2026-12-04 12:00:00'); // 13 h depois
        $this->artisan('reservas:expirar')->assertSuccessful();
        $this->assertSame('expirada', $reserva->fresh()->status);
    }

    private function sessaoComCheckInEm(string $instanteUtc): ClienteMesa
    {
        $this->emPontoDe($instanteUtc);

        return ClienteMesa::factory()->for($this->mesa, 'mesa')->create([
            'status' => 'em_andamento',
            'horario_reserva' => Carbon::parse($instanteUtc),
            'horario_checkin' => Carbon::parse($instanteUtc),
        ]);
    }

    private function emPontoDe(string $instanteUtc): void
    {
        Carbon::setTestNow(Carbon::parse($instanteUtc, 'UTC'));
    }
}
