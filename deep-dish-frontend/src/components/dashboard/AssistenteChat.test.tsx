import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AssistenteChat } from './AssistenteChat';
import { assistenteService } from '@/services/assistente.service';
import { ApiError } from '@/services/httpClient';

vi.mock('@/services/assistente.service', () => ({
  assistenteService: { perguntar: vi.fn(), conversaAtual: vi.fn() },
}));

const perguntar = vi.mocked(assistenteService.perguntar);
const conversaAtual = vi.mocked(assistenteService.conversaAtual);

/**
 * Renderiza e espera o restauro terminar. Sem isso o componente ainda esta em
 * "Recuperando a conversa...", com o campo desabilitado, e nenhuma pergunta sai.
 */
async function renderizar(props: React.ComponentProps<typeof AssistenteChat> = {}) {
  const resultado = render(<AssistenteChat {...props} />);
  await waitFor(() => expect(screen.queryByText(/Recuperando a conversa/)).not.toBeInTheDocument());
  return resultado;
}

function perguntarNaTela(texto: string) {
  fireEvent.change(screen.getByLabelText('Pergunta para o assistente'), { target: { value: texto } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar pergunta' }));
}

describe('Assistente do painel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // O padrao e "nunca perguntou nada": cada teste que quer historico
    // sobrescreve.
    conversaAtual.mockResolvedValue({ conversa_id: null, mensagens: [] });
  });

  it('nasce com sugestões de pergunta, e clicar em uma já pergunta', async () => {
    perguntar.mockResolvedValue({ conversa_id: 'c1', resposta: 'Sábado às 13h.', ferramentas_usadas: ['horario_de_pico'] });
    await renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Qual é o meu horário de pico?' }));

    expect(perguntar).toHaveBeenCalledWith('Qual é o meu horário de pico?', undefined);
    expect(await screen.findByText('Sábado às 13h.')).toBeInTheDocument();
  });

  it('mostra o estado de carregando enquanto a resposta não chega', async () => {
    let responder!: (r: Awaited<ReturnType<typeof assistenteService.perguntar>>) => void;
    perguntar.mockReturnValue(new Promise(resolve => { responder = resolve; }));
    await renderizar();

    perguntarNaTela('Como está a fila?');

    expect(screen.getByRole('status')).toHaveTextContent('Consultando os dados do restaurante…');
    expect(screen.getByRole('button', { name: 'Enviar pergunta' })).toBeDisabled();

    responder({ conversa_id: 'c1', resposta: 'Tranquila.', ferramentas_usadas: [] });

    expect(await screen.findByText('Tranquila.')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('a resposta mostra o indicador de origem e leva ao gráfico dele', async () => {
    perguntar.mockResolvedValue({
      conversa_id: 'c1',
      resposta: '25% desistiram nos últimos 90 dias.',
      // Repetida de propósito: o modelo pode chamar a mesma ferramenta duas vezes.
      ferramentas_usadas: ['taxa_de_abandono', 'taxa_de_abandono', 'giro_de_mesa'],
    });
    const onVerGrafico = vi.fn();
    await renderizar({ onVerGrafico });

    perguntarNaTela('Quanta gente desiste?');

    const fonte = await screen.findByRole('button', { name: 'Ver o gráfico Abandono da fila' });
    expect(screen.getAllByText('Abandono da fila')).toHaveLength(1);
    // Indicador sem gráfico no painel aparece como origem, mas não é link.
    expect(screen.getByText('Giro de mesa')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Giro de mesa/ })).not.toBeInTheDocument();

    fireEvent.click(fonte);
    expect(onVerGrafico).toHaveBeenCalledWith('abandono');
  });

  it('avisa quando a resposta não consultou nenhum indicador', async () => {
    perguntar.mockResolvedValue({ conversa_id: 'c1', resposta: 'Não tenho esse dado.', ferramentas_usadas: [] });
    await renderizar();

    perguntarNaTela('Qual o faturamento?');

    expect(await screen.findByText('Esta resposta não consultou nenhum indicador.')).toBeInTheDocument();
  });

  it('negrito do modelo vira destaque, sem asterisco na tela', async () => {
    perguntar.mockResolvedValue({ conversa_id: 'c1', resposta: 'O pico é **sábado às 20h**, com 115 entradas.', ferramentas_usadas: ['horario_de_pico'] });
    await renderizar();

    perguntarNaTela('Qual o pico?');

    const destaque = await screen.findByText('sábado às 20h');
    expect(destaque.tagName).toBe('STRONG');
    expect(document.body.textContent).not.toContain('**');
  });

  it('mantém o histórico e continua a mesma conversa', async () => {
    perguntar
      .mockResolvedValueOnce({ conversa_id: 'c1', resposta: 'Primeira resposta.', ferramentas_usadas: [] })
      .mockResolvedValueOnce({ conversa_id: 'c1', resposta: 'Segunda resposta.', ferramentas_usadas: [] });
    await renderizar();

    perguntarNaTela('Primeira pergunta');
    await screen.findByText('Primeira resposta.');
    perguntarNaTela('Segunda pergunta');
    await screen.findByText('Segunda resposta.');

    expect(perguntar).toHaveBeenLastCalledWith('Segunda pergunta', 'c1');
    expect(screen.getByText('Primeira pergunta')).toBeInTheDocument();
    expect(screen.getByText('Primeira resposta.')).toBeInTheDocument();
  });

  it('erro aparece na conversa e "Tentar novamente" refaz a mesma pergunta', async () => {
    perguntar
      .mockRejectedValueOnce(new ApiError(503, 'O provedor não respondeu.', { error: 'assistente_indisponivel' }))
      .mockResolvedValueOnce({ conversa_id: 'c1', resposta: 'Agora foi.', ferramentas_usadas: [] });
    await renderizar();

    perguntarNaTela('Qual o pico?');

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('O assistente não conseguiu responder');
    expect(alerta).toHaveTextContent('O provedor não respondeu.');

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));

    expect(await screen.findByText('Agora foi.')).toBeInTheDocument();
    expect(perguntar).toHaveBeenLastCalledWith('Qual o pico?', undefined);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    // A pergunta não é duplicada na conversa ao tentar de novo.
    expect(screen.getAllByText('Qual o pico?')).toHaveLength(1);
  });

  it('falha de rede tem mensagem própria', async () => {
    perguntar.mockRejectedValue(new TypeError('Failed to fetch'));
    await renderizar();

    perguntarNaTela('Qual o pico?');

    expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão com o servidor');
  });

  it('limite diário bloqueia novas perguntas e não oferece nova tentativa', async () => {
    perguntar.mockRejectedValue(new ApiError(
      429,
      'O limite diário do assistente foi atingido. Ele volta a funcionar amanhã.',
      { error: 'assistente_teto_tokens' },
    ));
    await renderizar();

    perguntarNaTela('Qual o pico?');

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('Limite diário atingido');
    expect(alerta).toHaveTextContent('Ele volta a funcionar amanhã.');
    expect(screen.queryByRole('button', { name: 'Tentar novamente' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Pergunta para o assistente')).toBeDisabled();
  });

  it('limite por minuto pede para aguardar e deixa tentar de novo', async () => {
    perguntar.mockRejectedValue(new ApiError(429, 'Muitas perguntas em pouco tempo.', { error: 'assistente_rate_limit' }));
    await renderizar();

    perguntarNaTela('Qual o pico?');

    expect(await screen.findByRole('alert')).toHaveTextContent('Muitas perguntas em pouco tempo');
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
    expect(screen.getByLabelText('Pergunta para o assistente')).not.toBeDisabled();
  });
  // ─── Restauro da conversa ──────────────────────────────────

  /**
   * O bug: mensagens e conversa_id viviam so em memoria e este componente
   * desmonta a cada troca de pagina do painel. No celular isso acontece a toda
   * navegacao. Pior que perder a tela, perdia-se o conversa_id — a pergunta
   * seguinte abria conversa NOVA e o modelo nao sabia do que se falava.
   */
  it('restaura a conversa salva ao montar e continua nela', async () => {
    conversaAtual.mockResolvedValue({
      conversa_id: 'c9',
      mensagens: [
        { papel: 'usuario', texto: 'Qual meu pico?' },
        { papel: 'assistente', texto: 'Sextas, às 20h.', ferramentas_usadas: ['horario_de_pico'] },
      ],
    });
    perguntar.mockResolvedValue({ conversa_id: 'c9', resposta: 'E o abandono é 12%.', ferramentas_usadas: [] });

    await renderizar();

    expect(screen.getByText('Qual meu pico?')).toBeInTheDocument();
    expect(screen.getByText('Sextas, às 20h.')).toBeInTheDocument();
    // O indicador de origem de cada resposta volta junto.
    expect(screen.getByText('Movimento por dia e horário')).toBeInTheDocument();
    // Sem sugestoes: a conversa nao esta vazia.
    expect(screen.queryByRole('button', { name: 'Qual é o meu horário de pico?' })).not.toBeInTheDocument();

    perguntarNaTela('E o abandono?');
    await screen.findByText('E o abandono é 12%.');

    expect(perguntar).toHaveBeenCalledWith('E o abandono?', 'c9');
  });

  it('não deixa perguntar antes de o restauro terminar', async () => {
    let devolver!: (c: Awaited<ReturnType<typeof assistenteService.conversaAtual>>) => void;
    conversaAtual.mockReturnValue(new Promise(resolve => { devolver = resolve; }));
    perguntar.mockResolvedValue({ conversa_id: 'c1', resposta: 'ok', ferramentas_usadas: [] });

    render(<AssistenteChat />);

    expect(screen.getByRole('status')).toHaveTextContent('Recuperando a conversa');
    expect(screen.getByLabelText('Pergunta para o assistente')).toBeDisabled();

    // Mandar agora abriria conversa nova e deixaria a salva orfa.
    perguntarNaTela('pergunta apressada');
    expect(perguntar).not.toHaveBeenCalled();

    devolver({ conversa_id: 'c1', mensagens: [{ papel: 'usuario', texto: 'de antes' }] });

    expect(await screen.findByText('de antes')).toBeInTheDocument();
    expect(screen.getByLabelText('Pergunta para o assistente')).not.toBeDisabled();
  });

  it('"Nova conversa" limpa a tela e a próxima pergunta abre outra conversa', async () => {
    conversaAtual.mockResolvedValue({
      conversa_id: 'c9',
      mensagens: [{ papel: 'usuario', texto: 'assunto antigo' }],
    });
    perguntar.mockResolvedValue({ conversa_id: 'c10', resposta: 'assunto novo.', ferramentas_usadas: [] });

    await renderizar();
    fireEvent.click(screen.getByRole('button', { name: /Nova conversa/ }));

    expect(screen.queryByText('assunto antigo')).not.toBeInTheDocument();
    // Tela vazia volta a oferecer as sugestoes.
    expect(screen.getByRole('button', { name: 'Qual é o meu horário de pico?' })).toBeInTheDocument();

    perguntarNaTela('outra coisa');
    await screen.findByText('assunto novo.');

    expect(perguntar).toHaveBeenCalledWith('outra coisa', undefined);
  });

  it('o botão de nova conversa só existe quando há conversa', async () => {
    await renderizar();

    expect(screen.queryByRole('button', { name: /Nova conversa/ })).not.toBeInTheDocument();
  });

  /** Nao poder restaurar e so comecar do zero — nao e motivo de alarme na tela. */
  it('falha ao restaurar começa do zero, em silêncio', async () => {
    conversaAtual.mockRejectedValue(new ApiError(500, 'banco fora do ar'));
    perguntar.mockResolvedValue({ conversa_id: 'c1', resposta: 'funcionou.', ferramentas_usadas: [] });

    await renderizar();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Qual é o meu horário de pico?' })).toBeInTheDocument();

    perguntarNaTela('e agora?');
    await screen.findByText('funcionou.');

    expect(perguntar).toHaveBeenCalledWith('e agora?', undefined);
  });
});
