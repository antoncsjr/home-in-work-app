// Regras do pedido no app: quais botões cada pessoa vê e o texto do pagamento.
// (Quem decide de verdade é a API; aqui garantimos que o app mostra o certo.)
import { acoesPara, estaPago, situacaoPagamento } from '../pedidos';

describe('acoesPara', () => {
  it('o profissional só desiste de um pedido aceito explicando o motivo', () => {
    const [desistir] = acoesPara('prestador', 'aceito');
    expect(desistir.novo).toBe('cancelado');
    expect(desistir.motivo.obrigatorio).toBe(true);
  });

  it('o cliente pode cancelar sem motivo obrigatório', () => {
    const [cancelar] = acoesPara('cliente', 'pendente');
    expect(cancelar.novo).toBe('cancelado');
    expect(cancelar.motivo.obrigatorio).toBeFalsy();
  });

  it('pedido terminado não tem botão nenhum', () => {
    for (const status of ['concluido', 'recusado', 'cancelado']) {
      expect(acoesPara('cliente', status)).toEqual([]);
      expect(acoesPara('prestador', status)).toEqual([]);
    }
  });

  it('papel desconhecido não quebra', () => {
    expect(acoesPara('visitante', 'pendente')).toEqual([]);
  });
});

describe('situacaoPagamento', () => {
  it.each([
    [{ status: 'pendente', pagamento: null }, 'Nenhuma cobrança'],
    [{ status: 'aceito', pagamento: null }, 'Aguardando pagamento do cliente'],
    [{ status: 'aceito', pagamento: { status: 'retido' } }, 'Pago, retido com segurança'],
    [{ status: 'em_disputa', pagamento: { status: 'retido' } }, 'Retido até resolver'],
    [{ status: 'concluido', pagamento: { status: 'liberado' } }, 'Liberado ao profissional'],
    [{ status: 'cancelado', pagamento: { status: 'devolvido' } }, 'Devolvido ao cliente'],
  ])('%o -> %s', (pedido, texto) => {
    expect(situacaoPagamento(pedido).texto).toBe(texto);
  });

  it('pago = retido ou já liberado', () => {
    expect(estaPago({ pagamento: { status: 'retido' } })).toBe(true);
    expect(estaPago({ pagamento: { status: 'liberado' } })).toBe(true);
    expect(estaPago({ pagamento: { status: 'aguardando' } })).toBe(false);
    expect(estaPago({ pagamento: null })).toBe(false);
  });
});
