import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import StatusBadge from '@/components/StatusBadge';
import ConfirmModal from '@/components/ConfirmModal';
import EmptyState from '@/components/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { queueService } from '@/services/queue.service';
import { reservationsService } from '@/services/reservations.service';
import { Reserva } from '@/types';
import { Users, Clock, Hash, ListOrdered, Home, PartyPopper, CalendarCheck, Info } from 'lucide-react';
import { toast } from 'sonner';
import { formatBRT, formatEspera, isEstimativaHistorica } from '@/lib/utils';
import { useRealtime } from '@/hooks/useRealtime';
import { useFilaAtual, FilaAtual } from '@/hooks/useFilaAtual';
import { useAuth } from '@/contexts/AuthContext';

interface PromotedInfo {
  // Sem socket, a promoção é descoberta pelo 404 da posição, que não traz a
  // reserva; aí a tela mostra só o restaurante.
  reserva?: Reserva;
  restaurantName: string;
  restaurantImage?: string;
}

const Queue: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const navState = location.state as FilaAtual | null;
  const { user } = useAuth();
  const { fila: state, saida, salvar, limpar } = useFilaAtual();

  const [loading, setLoading]       = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [promovidoPorEvento, setPromovidoPorEvento] = useState<PromotedInfo | null>(null);

  // Quem acabou de entrar na fila chega com ela no navigation state.
  useEffect(() => {
    if (navState?.entry) salvar(navState);
    setLoading(false);
  }, []);

  // Promoção para mesa: o evento traz o id da reserva criada.
  useRealtime(
    user?.id ? `cliente.${user.id}` : undefined,
    {
      'cliente.promovido': async dados => {
        const { reservaId } = dados as { reservaId: string };
        const reserva = await reservationsService.getReservationById(reservaId);
        const origem  = state ?? saida?.fila;
        setPromovidoPorEvento({
          reserva:         reserva ?? undefined,
          restaurantName:  reserva?.mesa?.restaurante?.name ?? origem?.restaurantName ?? 'Restaurante',
          restaurantImage: reserva?.mesa?.restaurante?.imagem_url ?? origem?.restaurantImage,
        });
        limpar();
      },
    }
  );

  const promoted: PromotedInfo | null = promovidoPorEvento ?? (saida?.status === 'atendido'
    ? { restaurantName: saida.fila.restaurantName, restaurantImage: saida.fila.restaurantImage }
    : null);

  // 'desistiu' é o próprio cliente saindo (em outra aba, por ex.): não é remoção.
  const removido = saida !== null && saida.status !== 'atendido' && saida.status !== 'desistiu';

  const handleCancel = async () => {
    if (!state) return;
    setCancelling(true);
    try {
      await queueService.cancelQueue(state.entry.id);
      toast.success('Você saiu da fila.');
      limpar();
      setCancelOpen(false);
    } catch {
      toast.error('Erro ao sair da fila. Tente novamente.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  // ── Tela: promovido da fila para reserva confirmada ──────────────────────
  if (promoted) {
    const { reserva, restaurantName, restaurantImage } = promoted;
    const mesaNumero = reserva?.mesa?.numero;

    return (
      <div className="max-w-lg mx-auto space-y-6 animate-fade-in">
        <Link
          to="/app"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors min-h-[44px]"
        >
          <Home className="h-4 w-4" />
          Início
        </Link>

        <div className="rounded-2xl bg-card p-6 shadow-card space-y-6 border border-emerald-500/30">
          {/* Restaurante */}
          <div className="flex items-center gap-3">
            {restaurantImage ? (
              <img src={restaurantImage} alt="" className="h-12 w-12 rounded-xl object-cover shrink-0" />
            ) : (
              <div className="h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                <span className="text-lg font-bold text-emerald-600 font-display">
                  {restaurantName.charAt(0)}
                </span>
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h2 className="font-display font-semibold text-foreground truncate">{restaurantName}</h2>
              <StatusBadge status="confirmada" />
            </div>
          </div>

          {/* Destaque */}
          <div className="rounded-xl bg-emerald-500/10 p-5 text-center space-y-2">
            <PartyPopper className="mx-auto h-10 w-10 text-emerald-600" />
            <h3 className="font-display text-xl font-bold text-foreground">Sua vez chegou!</h3>
            <p className="text-sm text-muted-foreground">
              {mesaNumero
                ? `A Mesa ${mesaNumero} foi reservada para você.`
                : 'Uma mesa foi reservada para você.'
              }
              {' '}Dirija-se ao restaurante e aguarde o check-in.
            </p>
          </div>

          {/* Horário */}
          {reserva?.horario_reserva && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <CalendarCheck className="h-4 w-4 shrink-0 text-primary" />
              {formatBRT(reserva.horario_reserva, {
                day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
              })}
            </div>
          )}

          <Button className="w-full min-h-[44px]" onClick={() => navigate('/app')}>
            Ver minhas reservas
          </Button>
        </div>
      </div>
    );
  }

  // ── Tela: removido da fila pelo restaurante ──────────────────────────────
  if (removido) {
    return (
      <div className="max-w-lg mx-auto space-y-6 animate-fade-in">
        <Link
          to="/app"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors min-h-[44px]"
        >
          <Home className="h-4 w-4" />
          Início
        </Link>

        <div className="rounded-2xl bg-card p-6 shadow-card space-y-5 border border-border">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center shrink-0">
              <Info className="h-5 w-5 text-muted-foreground" />
            </div>
            <h2 className="font-display text-lg font-semibold text-foreground">
              Sua posição na fila foi encerrada
            </h2>
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">
            O restaurante precisou reorganizar os atendimentos e encerrou sua posição na fila.
            Isso pode acontecer por inatividade prolongada ou ajustes internos.
            Fique à vontade para entrar na fila novamente quando quiser.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Button className="flex-1 min-h-[44px]" onClick={() => navigate(-1)}>
              Voltar ao restaurante
            </Button>
            <Button variant="outline" className="flex-1 min-h-[44px]" onClick={() => navigate('/app')}>
              Ir para o início
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── Tela: fora da fila ────────────────────────────────────────────────────
  if (!state) {
    return (
      <EmptyState
        icon={<ListOrdered className="h-7 w-7" />}
        title="Você não está em nenhuma fila"
        description="Entre na fila de um restaurante para acompanhar sua posição."
        action={<Button onClick={() => navigate('/app/search')}>Ver restaurantes</Button>}
      />
    );
  }

  // ── Tela: aguardando na fila ──────────────────────────────────────────────
  const { entry, restaurantName, restaurantImage } = state;

  // Exige minutos + nivel válidos juntos — um nivel ausente/quebrado não pode
  // ser silenciosamente tratado como 'padrao' (ver isEstimativaHistorica).
  const nivelValido = entry.nivel === 'especifico' || entry.nivel === 'amplo' || entry.nivel === 'padrao';
  const temEstimativa = typeof entry.espera_estimada_minutos === 'number'
    && !Number.isNaN(entry.espera_estimada_minutos)
    && nivelValido;
  const esperaHistorica = isEstimativaHistorica(entry.nivel);
  const esperaValue = temEstimativa
    ? (esperaHistorica ? `~${entry.espera_estimada_minutos}` : `${entry.espera_estimada_minutos}`)
    : '—';
  const esperaCaption = temEstimativa && !esperaHistorica ? 'Estimativa aproximada' : undefined;

  return (
    <div className="max-w-lg mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold text-foreground">Acompanhar fila</h1>
        <Link
          to="/app"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors min-h-[44px]"
        >
          <Home className="h-4 w-4" />
          Início
        </Link>
      </div>

      <div className="rounded-2xl bg-card p-6 shadow-card space-y-6">
        {/* Restaurante */}
        <div className="flex items-center gap-3">
          {restaurantImage ? (
            <img src={restaurantImage} alt="" className="h-12 w-12 rounded-xl object-cover shrink-0" />
          ) : (
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <span className="text-lg font-bold text-primary font-display">
                {restaurantName?.charAt(0)}
              </span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="font-display font-semibold text-foreground truncate">{restaurantName}</h2>
            {/* Quando você entrou, não a janela da fila. O horarioReserva é o
                balde de hora cheia: quem entrava 20:56 lia "20:00" e achava que
                o sistema tinha errado a hora. */}
            {entry.created_at && (
              <p className="text-xs text-muted-foreground mt-0.5">
                Entrou às {formatBRT(entry.created_at, { hour: '2-digit', minute: '2-digit' })}
                {' · '}
                {formatEspera(entry.created_at)}
              </p>
            )}
          </div>
          <StatusBadge status="waiting" />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { icon: Hash,  value: entry.posicao,      label: 'Posição', caption: (entry.protegida ? 'garantida' : 'por chegada') as string | undefined },
            { icon: Clock, value: esperaValue,        label: 'min est.', caption: esperaCaption },
            { icon: Users, value: entry.qntd_pessoas, label: 'Pessoas', caption: undefined as string | undefined },
          ].map((stat, i) => (
            <div key={i} className="rounded-xl bg-secondary/60 p-4 text-center">
              <stat.icon className="mx-auto h-5 w-5 text-primary" />
              <p className="mt-2 text-2xl font-bold text-foreground font-display">
                {stat.value}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{stat.label}</p>
              {stat.caption && (
                <p className="text-[10px] text-muted-foreground/70 italic mt-0.5">{stat.caption}</p>
              )}
            </div>
          ))}
        </div>

        <p className="text-xs text-center text-muted-foreground">
          Sua posição é atualizada automaticamente.
        </p>

        {/* A posição é a da fila de espera, não uma promessa de ordem de chamada:
            quem encaixa melhor numa mesa que vagou pode ser chamado antes — até
            esperar o tempo máximo, quando a prioridade passa a ser garantida. */}
        <p className="rounded-xl bg-secondary/60 px-4 py-3 text-xs leading-relaxed text-muted-foreground" data-testid="aviso-prioridade">
          {entry.protegida
            ? 'Você já esperou o tempo máximo: tem prioridade garantida e ninguém passa na sua frente quando houver mesa para o seu grupo.'
            : `Esta posição é por ordem de chegada. Um grupo que combine melhor com uma mesa que vagar pode ser chamado antes de você${
                typeof entry.protecao_em_minutos === 'number' && entry.protecao_em_minutos > 0
                  ? `; sua vez fica garantida em cerca de ${entry.protecao_em_minutos} min.`
                  : '. Depois de um tempo de espera, a sua vez fica garantida.'
              }`}
        </p>

        <Button variant="outline" className="w-full min-h-[44px]" onClick={() => setCancelOpen(true)}>
          Sair da fila
        </Button>
      </div>

      <ConfirmModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
        title="Sair da fila?"
        description="Você perderá sua posição atual. Tem certeza?"
        confirmLabel="Sair da fila"
        isLoading={cancelling}
      />
    </div>
  );
};

export default Queue;
