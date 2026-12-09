// A janela do motivo: quando é obrigatório, não deixa confirmar sem explicar.
import { fireEvent, render, screen } from '@testing-library/react-native';

import JanelaMotivo from '../componentes/JanelaMotivo';

async function abrir(props = {}) {
  const aoConfirmar = jest.fn();
  const aoFechar = jest.fn();
  await render(
    <JanelaMotivo
      visivel
      titulo="Não vou poder ir"
      motivos={['Fiquei doente', 'Imprevisto de família']}
      rotuloConfirmar="Cancelar o pedido"
      aoConfirmar={aoConfirmar}
      aoFechar={aoFechar}
      {...props}
    />,
  );
  return { aoConfirmar, aoFechar };
}

it('obrigatório: sem motivo, avisa e não confirma', async () => {
  const { aoConfirmar } = await abrir({ obrigatorio: true });
  await fireEvent.press(screen.getByText('Cancelar o pedido'));
  expect(aoConfirmar).not.toHaveBeenCalled();
  expect(screen.getByText('Escolha um motivo ou escreva o que aconteceu.')).toBeTruthy();
});

it('tocar num motivo pronto e confirmar manda esse motivo', async () => {
  const { aoConfirmar } = await abrir({ obrigatorio: true });
  await fireEvent.press(screen.getByText('Fiquei doente'));
  await fireEvent.press(screen.getByText('Cancelar o pedido'));
  expect(aoConfirmar).toHaveBeenCalledWith('Fiquei doente');
});

it('texto escrito também vale (sem espaços sobrando)', async () => {
  const { aoConfirmar } = await abrir({ obrigatorio: true });
  await fireEvent.changeText(screen.getByLabelText('Motivo'), '  Carro quebrou no caminho  ');
  await fireEvent.press(screen.getByText('Cancelar o pedido'));
  expect(aoConfirmar).toHaveBeenCalledWith('Carro quebrou no caminho');
});

it('opcional: confirmar sem motivo manda null', async () => {
  const { aoConfirmar } = await abrir();
  expect(screen.getByText('Motivo (opcional)')).toBeTruthy();
  await fireEvent.press(screen.getByText('Cancelar o pedido'));
  expect(aoConfirmar).toHaveBeenCalledWith(null);
});
