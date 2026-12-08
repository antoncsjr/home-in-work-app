// Lembra se a pessoa já viu as 3 telas de apresentação (só aparecem na
// primeira vez que o app abre). Guardado no próprio celular: não é dado
// pessoal, é só um "sim, já vi".
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const CHAVE = 'ja_viu_apresentacao';
const Contexto = createContext(null);

export function ProvedorApresentacao({ children }) {
  // null = ainda lendo do celular; true/false = já sabemos
  const [viu, setViu] = useState(null);

  useEffect(() => {
    SecureStore.getItemAsync(CHAVE)
      .then((valor) => setViu(valor === 'sim'))
      .catch(() => setViu(true)); // se não der para ler, não prende a pessoa na apresentação
  }, []);

  const marcarComoVista = useCallback(async () => {
    setViu(true);
    try {
      await SecureStore.setItemAsync(CHAVE, 'sim');
    } catch {
      // Sem problema: no pior caso, a apresentação aparece de novo na próxima vez
    }
  }, []);

  return <Contexto.Provider value={{ viu, marcarComoVista }}>{children}</Contexto.Provider>;
}

export function useApresentacao() {
  return useContext(Contexto);
}
