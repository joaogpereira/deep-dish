<?php

namespace App\Http\Controllers;

use App\Models\AssistenteConversa;
use App\Models\AssistenteMensagem;
use App\Models\AssistenteUso;
use App\Services\AssistenteService;
use App\Services\RespostaAssistente;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * POST /api/restaurante/assistente/chat (#179).
 *
 * A inteligência está no AssistenteService (#178). Este controller cuida do que
 * fica em volta: de quem é a conversa, o que volta como contexto, e quanto o
 * restaurante ainda pode gastar.
 */
class AssistenteChatController extends Controller
{
    /** O "dia" do teto é o dia do restaurante, não o do servidor. */
    private const FUSO = 'America/Sao_Paulo';

    public function __construct(private readonly AssistenteService $assistente) {}

    public function chat(Request $request): JsonResponse
    {
        $validado = $request->validate([
            'mensagem' => ['required', 'string', 'max:2000'],
            'conversa_id' => ['nullable', 'uuid'],
        ]);

        $restauranteId = (string) auth('restaurante')->id();

        $conversa = null;
        if (isset($validado['conversa_id'])) {
            // 404 e não 403: para quem não é dono, a conversa não existe.
            $conversa = AssistenteConversa::where('id', $validado['conversa_id'])
                ->where('restaurante_id', $restauranteId)
                ->first();

            if ($conversa === null) {
                return response()->json([
                    'error' => 'conversa_nao_encontrada',
                    'message' => 'Conversa não encontrada.',
                ], 404);
            }
        }

        if ($this->consumoDoDia($restauranteId) >= config('assistente.teto_tokens_dia')) {
            return response()->json([
                'error' => 'assistente_teto_tokens',
                'message' => 'O limite diário do assistente foi atingido. Ele volta a funcionar amanhã.',
            ], 429);
        }

        $trava = Cache::lock("assistente:chat:{$restauranteId}", config('assistente.trava_segundos'));

        if (! $trava->get()) {
            return response()->json([
                'error' => 'assistente_ocupado',
                'message' => 'Ainda estou respondendo sua pergunta anterior. Aguarde a resposta.',
            ], 409);
        }

        try {
            $historico = $conversa ? $this->historico($conversa) : [];

            $resposta = $this->assistente->perguntar($restauranteId, $validado['mensagem'], $historico);

            if ($resposta->ok) {
                $conversa = $this->gravarTurno($restauranteId, $conversa, $resposta, count($historico));
            }

            $this->registrarUso($restauranteId, $conversa, $resposta);
        } finally {
            $trava->release();
        }

        if (! $resposta->ok) {
            return response()->json([
                'error' => 'assistente_indisponivel',
                'message' => $resposta->erro,
            ], 503);
        }

        return response()->json([
            'conversa_id' => $conversa->id,
            'resposta' => $resposta->texto,
            'ferramentas_usadas' => $resposta->ferramentasUsadas,
        ]);
    }

    /**
     * GET /api/restaurante/assistente/conversa
     *
     * A conversa em aberto do restaurante. Sem isto, a tela guardava as
     * mensagens e o conversa_id só em memória: trocar de página zerava os dois,
     * e a pergunta seguinte abria conversa NOVA — ou seja, não era só o
     * histórico que desaparecia da tela, o modelo perdia o fio. No celular
     * acontecia a toda navegação.
     *
     * O servidor é a fonte da verdade, não o localStorage: a conversa é do
     * restaurante, e assim ela acompanha quem abre o painel em outro aparelho.
     */
    public function conversa(): JsonResponse
    {
        $restauranteId = (string) auth('restaurante')->id();

        // A mais recentemente TOCADA, não a mais recentemente criada: o
        // gravarTurno() dá touch() a cada turno, então updated_at é a conversa
        // em que se estava falando.
        $conversa = AssistenteConversa::where('restaurante_id', $restauranteId)
            ->orderByDesc('updated_at')
            ->first();

        if ($conversa === null) {
            return response()->json(['conversa_id' => null, 'mensagens' => []]);
        }

        return response()->json([
            'conversa_id' => $conversa->id,
            'mensagens' => $this->paraExibicao($conversa),
        ]);
    }

    /**
     * A conversa no formato que a TELA mostra — diferente do historico(), que
     * monta o que o modelo consome.
     *
     * Duas diferenças. Primeira: aqui entram as ferramentas, porque é delas que
     * sai o "Baseado em" de cada resposta. Esse vínculo não está em coluna
     * nenhuma, é posicional — as mensagens 'tool' de um turno ficam entre a
     * pergunta e a resposta final —, então acumula os nomes e esvazia nas DUAS
     * bordas do turno. Em conversa bem formada um reset só já bastaria; o outro
     * é para um trecho torto (sobra de turno interrompido) não pendurar a
     * ferramenta de um turno na resposta do seguinte.
     *
     * Segunda: o corte é o mesmo teto de turnos que o modelo recebe. Mostrar
     * mais do que ele lembra criaria a ilusão de que a conversa inteira está no
     * contexto, e "como eu te perguntei lá em cima" falharia sem explicação.
     *
     * @return list<array{papel: string, texto: string, ferramentas_usadas?: list<string>}>
     */
    private function paraExibicao(AssistenteConversa $conversa): array
    {
        $saida = [];
        $ferramentas = [];

        foreach ($conversa->mensagens()->get(['role', 'content', 'name']) as $mensagem) {
            if ($mensagem->role === 'tool') {
                if (is_string($mensagem->name) && $mensagem->name !== '') {
                    $ferramentas[] = $mensagem->name;
                }

                continue;
            }

            $texto = trim((string) $mensagem->content);

            // Assistente sem texto é o pedido de ferramenta: não tem bolha.
            if ($texto === '') {
                continue;
            }

            if ($mensagem->role === 'user') {
                $saida[] = ['papel' => 'usuario', 'texto' => $texto];
                $ferramentas = [];
            } elseif ($mensagem->role === 'assistant') {
                $saida[] = [
                    'papel' => 'assistente',
                    'texto' => $texto,
                    'ferramentas_usadas' => array_values(array_unique($ferramentas)),
                ];
                $ferramentas = [];
            }
        }

        $limite = max(0, (int) config('assistente.historico_turnos')) * 2;

        return $limite > 0 && count($saida) > $limite
            ? array_values(array_slice($saida, -$limite))
            : $saida;
    }

    /**
     * Os últimos turnos, só com o texto de usuário e assistente.
     *
     * As trocas de ferramenta ficam de fora por dois motivos. Custo: o resultado
     * de uma ferramenta é a parte mais pesada da conversa e a resposta final já
     * diz o que importava dele. Formato: cortar o histórico no meio de uma troca
     * deixaria uma mensagem 'tool' sem a 'tool_calls' que a originou, e o
     * provedor recusa a requisição inteira.
     *
     * Turno com falha não é gravado, então as mensagens sempre vêm em pares.
     *
     * @return list<array{role: string, content: string}>
     */
    private function historico(AssistenteConversa $conversa): array
    {
        $limite = max(0, (int) config('assistente.historico_turnos')) * 2;

        if ($limite === 0) {
            return [];
        }

        return $conversa->mensagens()
            ->reorder('posicao', 'desc')
            ->whereIn('role', ['user', 'assistant'])
            ->whereNotNull('content')
            ->limit($limite)
            ->get(['role', 'content'])
            ->reverse()
            ->map(fn (AssistenteMensagem $m) => ['role' => $m->role, 'content' => $m->content])
            ->values()
            ->all();
    }

    /**
     * Grava as mensagens novas do turno: a pergunta, as trocas de ferramenta e a
     * resposta. As mensagens devolvidas pelo serviço começam pelo prompt de
     * sistema e pelo histórico enviado, que já estão no banco (ou não são
     * gravados, no caso do sistema).
     */
    private function gravarTurno(
        string $restauranteId,
        ?AssistenteConversa $conversa,
        RespostaAssistente $resposta,
        int $tamanhoDoHistorico,
    ): AssistenteConversa {
        $novas = array_slice($resposta->mensagens, 1 + $tamanhoDoHistorico);

        return DB::transaction(function () use ($restauranteId, $conversa, $novas) {
            $conversa ??= AssistenteConversa::create(['restaurante_id' => $restauranteId]);
            $posicao = (int) $conversa->mensagens()->max('posicao');

            foreach ($novas as $mensagem) {
                $conversa->mensagens()->create([
                    'posicao' => ++$posicao,
                    'role' => $mensagem['role'],
                    'content' => $mensagem['content'] ?? null,
                    'tool_calls' => $mensagem['tool_calls'] ?? null,
                    'tool_call_id' => $mensagem['tool_call_id'] ?? null,
                    'name' => $mensagem['name'] ?? null,
                ]);
            }

            $conversa->touch();

            return $conversa;
        });
    }

    /** Pergunta que falhou também conta: o provedor cobra os tokens mesmo assim. */
    private function registrarUso(string $restauranteId, ?AssistenteConversa $conversa, RespostaAssistente $resposta): void
    {
        AssistenteUso::create([
            'restaurante_id' => $restauranteId,
            'conversa_id' => $conversa?->id,
            'tokens_prompt' => $resposta->uso['prompt'],
            'tokens_resposta' => $resposta->uso['resposta'],
            'tokens_total' => $resposta->uso['total'],
            'ok' => $resposta->ok,
        ]);
    }

    private function consumoDoDia(string $restauranteId): int
    {
        $inicioDoDia = CarbonImmutable::now(self::FUSO)->startOfDay()->utc();

        return (int) AssistenteUso::where('restaurante_id', $restauranteId)
            ->where('created_at', '>=', $inicioDoDia)
            ->sum('tokens_total');
    }
}
