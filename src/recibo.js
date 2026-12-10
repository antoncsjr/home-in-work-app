// Recibo do serviço (para o Imposto de Renda do autônomo).
//
// A API monta o recibo em HTML (GET /pedidos/{id}/recibo); aqui o celular
// transforma em PDF e abre o "Compartilhar" (WhatsApp, e-mail, Arquivos...).
// O PDF fica só no celular: o app não guarda cópia em lugar nenhum.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export async function compartilharRecibo(chamarLogado, pedidoId) {
  const html = await chamarLogado(`/pedidos/${pedidoId}/recibo`, { formato: 'texto' });
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf', // iPhone: avisa que é um PDF
      dialogTitle: 'Recibo do serviço',
    });
  } else {
    // Sem "Compartilhar" (raro): abre a tela de imprimir, que também salva em PDF
    await Print.printAsync({ html });
  }
}
