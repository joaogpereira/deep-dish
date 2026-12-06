import { httpClient } from './httpClient';

// Contrato de POST /restaurante/assistente/chat (AssistenteChatController, #179).

export interface RespostaDoAssistente {
  conversa_id: string;
  resposta: string;
  /** Nomes das ferramentas de analytics que o modelo consultou para responder. */
  ferramentas_usadas: string[];
}

/** Uma bolha da conversa, como ela volta de GET /restaurante/assistente/conversa. */
export interface MensagemSalva {
  papel: 'usuario' | 'assistente';
  texto: string;
  /** Só nas do assistente. Alimenta o "Baseado em" de cada resposta. */
  ferramentas_usadas?: string[];
}

export interface ConversaSalva {
  /** null quando o restaurante nunca perguntou nada. */
  conversa_id: string | null;
  mensagens: MensagemSalva[];
}

export const assistenteService = {
  async perguntar(mensagem: string, conversaId?: string): Promise<RespostaDoAssistente> {
    return httpClient.post('/restaurante/assistente/chat', { mensagem, conversa_id: conversaId });
  },

  /** A conversa em aberto. Chamada ao montar a tela, para o chat não zerar. */
  async conversaAtual(): Promise<ConversaSalva> {
    return httpClient.get('/restaurante/assistente/conversa');
  },
};
