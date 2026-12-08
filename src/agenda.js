// "Adicionar à agenda do celular": abre a tela de NOVO EVENTO do próprio
// celular, já preenchida. A pessoa confere e toca em "Salvar" (ou desiste).
// Assim o app nunca lê a agenda de ninguém nem cria evento escondido; por isso
// usamos createEventInCalendarAsync (a janela do sistema) e não createEventAsync.
import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import { Platform } from 'react-native';

// No navegador não existe agenda do celular: o botão nem aparece
export const agendaDisponivel = Platform.OS !== 'web';

// Sem duração combinada ("a combinar"), reservamos 1 hora na agenda
const DURACAO_PADRAO_MINUTOS = 60;

export async function adicionarNaAgenda(pedido, souPrestador) {
  // data_desejada vem sem fuso ("2027-01-15T14:00:00") = hora local, e o
  // new Date() lê exatamente assim
  const inicio = new Date(pedido.data_desejada);
  const minutos = pedido.duracao_minutos ?? DURACAO_PADRAO_MINUTOS;
  const fim = new Date(inicio.getTime() + minutos * 60000);
  const outraPessoa = souPrestador ? pedido.cliente : pedido.prestador;
  const resultado = await createEventInCalendarAsync({
    title: souPrestador
      ? `${pedido.servico.titulo} - ${outraPessoa.nome.split(' ')[0]}`
      : `${pedido.servico.titulo} com ${outraPessoa.nome.split(' ')[0]}`,
    startDate: inicio,
    endDate: fim,
    location: pedido.endereco ?? undefined,
    notes: `Pedido #${pedido.id} no Home In Work. Mudanças de horário ficam no app.`,
    alarms: [{ relativeOffset: -60 }], // o celular avisa 1 hora antes
  });
  return resultado?.action; // 'saved', 'canceled', 'done'...
}
