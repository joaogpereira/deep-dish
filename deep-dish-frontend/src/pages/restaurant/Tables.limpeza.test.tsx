import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Tables from './Tables';
import { mesasService } from '@/services/mesas.service';
import type { Mesa, MesaStatus } from '@/types';

/**
 * O botão de limpeza aparece conforme o estado da mesa (#171).
 *
 * O ciclo é `aguardando_limpeza -> em_limpeza -> livre`, e cada passo é uma ação
 * do painel. O teste olha o argumento mandado ao serviço, não o texto na tela: o
 * que importa é qual transição foi pedida, e um rótulo errado quebraria menos que
 * uma transição errada.
 */

vi.mock('@/services/mesas.service', () => ({
  mesasService: { list: vi.fn(), update: vi.fn(), create: vi.fn(), remove: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'rest-1', name: 'Restaurante' } }),
}));
vi.mock('@/hooks/useRealtime', () => ({ useRealtime: () => undefined }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const listar = vi.mocked(mesasService.list);
const atualizar = vi.mocked(mesasService.update);

function mesa(status: MesaStatus): Mesa {
  return {
    id: 'mesa-1',
    restaurante_id: 'rest-1',
    numero: 7,
    capacidade: 4,
    status,
  } as unknown as Mesa;
}

beforeEach(() => {
  vi.clearAllMocks();
  atualizar.mockImplementation(async (_id, dados) => mesa(dados.status as MesaStatus));
});

describe('Tela de mesas — ciclo de limpeza', () => {
  it('mesa aguardando limpeza oferece iniciar, e pede em_limpeza', async () => {
    listar.mockResolvedValue([mesa('aguardando_limpeza')]);
    render(<Tables />);

    fireEvent.click(await screen.findByRole('button', { name: /iniciar limpeza/i }));

    await waitFor(() => expect(atualizar).toHaveBeenCalledWith('mesa-1', { status: 'em_limpeza' }));
  });

  it('mesa em limpeza oferece concluir, e pede livre', async () => {
    listar.mockResolvedValue([mesa('em_limpeza')]);
    render(<Tables />);

    fireEvent.click(await screen.findByRole('button', { name: /limpeza concluída/i }));

    await waitFor(() => expect(atualizar).toHaveBeenCalledWith('mesa-1', { status: 'livre' }));
  });

  it('mesa livre não mostra botão de limpeza', async () => {
    listar.mockResolvedValue([mesa('livre')]);
    render(<Tables />);

    // Espera a lista aparecer antes de afirmar a ausência.
    await screen.findByRole('button', { name: /bloquear/i });

    expect(screen.queryByRole('button', { name: /limpeza/i })).toBeNull();
  });
});

/**
 * O chip de prioridade das mesas em limpeza.
 *
 * O problema que ele resolve: `aguardando_limpeza` e o unico status desta tela
 * que e tarefa com relogio — pela #171 a fila nao anda ate alguem concluir. Com
 * o grid na ordem numerica do salao, essa tarefa pode estar varias rolagens
 * abaixo no celular.
 *
 * O que os testes travam, e que e facil quebrar numa refatoracao:
 * 1. a contagem e das que AGUARDAM, nao de todas no ciclo;
 * 2. o filtro mostra tambem as `em_limpeza`, senao o card some no clique de
 *    "Iniciar limpeza" e a tarefa fica sem como ser concluida;
 * 3. a ordem numerica e preservada — esta tela e um mapa do salao.
 */

function mesaN(numero: number, status: MesaStatus): Mesa {
  return {
    id: `mesa-${numero}`,
    restaurante_id: 'rest-1',
    numero,
    capacidade: 4,
    status,
  } as unknown as Mesa;
}

const nomeDoChip = /limpeza/i;

describe('Tela de mesas — chip de prioridade da limpeza', () => {
  it('não aparece quando nenhuma mesa precisa de limpeza', async () => {
    listar.mockResolvedValue([mesaN(1, 'livre'), mesaN(2, 'ocupada')]);
    render(<Tables />);

    await screen.findByText('Mesa 1');

    expect(screen.queryByRole('button', { name: nomeDoChip })).toBeNull();
  });

  it('conta apenas as que aguardam, não as que já estão em limpeza', async () => {
    listar.mockResolvedValue([
      mesaN(1, 'aguardando_limpeza'),
      mesaN(2, 'em_limpeza'),
      mesaN(3, 'aguardando_limpeza'),
      mesaN(4, 'livre'),
    ]);
    render(<Tables />);

    // Duas aguardando, embora tres estejam no ciclo.
    expect(await screen.findByRole('button', { name: /2 mesas aguardando limpeza/i })).toBeTruthy();
  });

  it('usa o singular com uma mesa só', async () => {
    listar.mockResolvedValue([mesaN(5, 'aguardando_limpeza')]);
    render(<Tables />);

    expect(await screen.findByRole('button', { name: /1 mesa aguardando limpeza/i })).toBeTruthy();
  });

  it('quando ninguém aguarda mas há limpeza em curso, muda o rótulo', async () => {
    listar.mockResolvedValue([mesaN(1, 'em_limpeza'), mesaN(2, 'livre')]);
    render(<Tables />);

    expect(await screen.findByRole('button', { name: /1 mesa em limpeza/i })).toBeTruthy();
  });

  it('filtra o grid ao ser clicado, e mantém as em_limpeza visíveis', async () => {
    listar.mockResolvedValue([
      mesaN(1, 'livre'),
      mesaN(2, 'aguardando_limpeza'),
      mesaN(3, 'ocupada'),
      mesaN(4, 'em_limpeza'),
    ]);
    render(<Tables />);

    fireEvent.click(await screen.findByRole('button', { name: /aguardando limpeza/i }));

    await waitFor(() => expect(screen.queryByText('Mesa 1')).toBeNull());
    expect(screen.queryByText('Mesa 3')).toBeNull();
    // As duas do ciclo ficam: a 4 precisa continuar clicável para concluir.
    expect(screen.getByText('Mesa 2')).toBeTruthy();
    expect(screen.getByText('Mesa 4')).toBeTruthy();
  });

  it('preserva a ordem numérica — não reordena por status', async () => {
    listar.mockResolvedValue([
      mesaN(2, 'aguardando_limpeza'),
      mesaN(5, 'em_limpeza'),
      mesaN(9, 'aguardando_limpeza'),
    ]);
    render(<Tables />);

    fireEvent.click(await screen.findByRole('button', { name: /aguardando limpeza/i }));

    await waitFor(() => expect(screen.getByText('Mesa 2')).toBeTruthy());
    const numeros = screen.getAllByText(/^Mesa \d+$/).map(el => el.textContent);
    expect(numeros).toEqual(['Mesa 2', 'Mesa 5', 'Mesa 9']);
  });

  it('volta a mostrar todas ao ser clicado de novo', async () => {
    listar.mockResolvedValue([mesaN(1, 'livre'), mesaN(2, 'aguardando_limpeza')]);
    render(<Tables />);

    const chip = await screen.findByRole('button', { name: /aguardando limpeza/i });

    fireEvent.click(chip);
    await waitFor(() => expect(screen.queryByText('Mesa 1')).toBeNull());

    fireEvent.click(chip);
    await waitFor(() => expect(screen.getByText('Mesa 1')).toBeTruthy());
  });

  it('o filtro se desliga sozinho quando a última limpeza termina', async () => {
    listar.mockResolvedValue([mesaN(1, 'livre'), mesaN(2, 'em_limpeza')]);
    render(<Tables />);

    fireEvent.click(await screen.findByRole('button', { name: /em limpeza/i }));
    await waitFor(() => expect(screen.queryByText('Mesa 1')).toBeNull());

    // Concluir a limpeza esvazia o recorte; a tela nao pode ficar vazia.
    atualizar.mockResolvedValueOnce(mesaN(2, 'livre'));
    fireEvent.click(screen.getByRole('button', { name: /limpeza concluída/i }));

    await waitFor(() => expect(screen.getByText('Mesa 1')).toBeTruthy());
    expect(screen.queryByRole('button', { name: nomeDoChip })).toBeNull();
  });
});
