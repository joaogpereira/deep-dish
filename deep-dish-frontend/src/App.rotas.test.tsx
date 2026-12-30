import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import App from './App';
import { lerDestino } from '@/lib/redirectAposLogin';

/**
 * A tabela de rotas do App monta de verdade (#237).
 *
 * Os outros testes montam páginas isoladas sob MemoryRouter, então ninguém
 * exercitava o App.tsx real — as 30 <Route>, os dois ProtectedRoute e o
 * BrowserRouter. Era o ponto cego que uma troca de major do react-router
 * atravessaria sem quebrar teste nenhum.
 *
 * O teste navega pelo history do jsdom antes de montar, que é como o
 * BrowserRouter descobre o caminho, e cobre três coisas: página pública
 * renderiza, caminho desconhecido cai no NotFound, e rota protegida sem sessão
 * manda para o login guardando o destino (o que faz o QR da fila sobreviver).
 */

vi.mock('@/services/auth.service', () => ({
  authService: {
    getMeCliente: vi.fn(),
    getMeRestaurante: vi.fn(),
    loginCliente: vi.fn(),
    loginRestaurante: vi.fn(),
    logoutCliente: vi.fn(),
    logoutRestaurante: vi.fn(),
  },
}));
vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
  Toaster: () => null,
}));
// As partículas da landing animam fora do ciclo do React e seguem disparando
// depois do unmount, o que vira erro não tratado e derruba a suíte inteira.
// Elas são decoração: o que este teste olha é qual rota montou.
vi.mock('@/components/ui/sparkles', () => ({
  SparklesCore: () => null,
  default: () => null,
}));

function montarEm(caminho: string) {
  window.history.pushState({}, '', caminho);
  return render(<App />);
}

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('tabela de rotas do App', () => {
  it('renderiza a landing na raiz', async () => {
    montarEm('/');
    expect(await screen.findAllByText(/Deep Dish/i)).not.toHaveLength(0);
  });

  // Cada rota é identificada por algo só dela, para o teste não passar
  // renderizando a página errada.
  it.each([
    ['/login', /seu@email\.com/i],
    ['/register', /000\.000\.000-00/],
    ['/restaurant/login', /admin@restaurante\.com/i],
  ])('renderiza a rota pública %s', async (caminho, marca) => {
    montarEm(caminho);
    expect(await screen.findByPlaceholderText(marca)).toBeTruthy();
  });

  it('renderiza a página de erro do QR', async () => {
    montarEm('/qr-erro');
    expect(
      await screen.findByText(/Não foi possível entrar na fila/i)
    ).toBeTruthy();
  });

  it('caminho desconhecido cai no NotFound', async () => {
    montarEm('/isso-nao-existe');
    expect(
      await screen.findByText(/Essa página não está no cardápio/i)
    ).toBeTruthy();
  });

  it('rota de cliente sem sessão vai para o login e guarda o destino', async () => {
    montarEm('/app/restaurants/abc-123/entrar-na-fila');

    await waitFor(() => expect(window.location.pathname).toBe('/login'));
    expect(lerDestino()).toBe('/app/restaurants/abc-123/entrar-na-fila');
  });

  it('rota de restaurante sem sessão vai para o login sem guardar destino', async () => {
    montarEm('/restaurant/dashboard');

    await waitFor(() => expect(window.location.pathname).toBe('/login'));
    // Só a área do cliente guarda destino: o painel não tem fluxo de QR.
    expect(lerDestino()).toBeNull();
  });
});
