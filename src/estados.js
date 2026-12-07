// Os 27 estados (26 + Distrito Federal), na ordem alfabética do NOME.
// A API aceita só estas siglas: qualquer outra coisa ela recusa (422).
export const ESTADOS = [
  ['AC', 'Acre'],
  ['AL', 'Alagoas'],
  ['AP', 'Amapá'],
  ['AM', 'Amazonas'],
  ['BA', 'Bahia'],
  ['CE', 'Ceará'],
  ['DF', 'Distrito Federal'],
  ['ES', 'Espírito Santo'],
  ['GO', 'Goiás'],
  ['MA', 'Maranhão'],
  ['MT', 'Mato Grosso'],
  ['MS', 'Mato Grosso do Sul'],
  ['MG', 'Minas Gerais'],
  ['PA', 'Pará'],
  ['PB', 'Paraíba'],
  ['PR', 'Paraná'],
  ['PE', 'Pernambuco'],
  ['PI', 'Piauí'],
  ['RJ', 'Rio de Janeiro'],
  ['RN', 'Rio Grande do Norte'],
  ['RS', 'Rio Grande do Sul'],
  ['RO', 'Rondônia'],
  ['RR', 'Roraima'],
  ['SC', 'Santa Catarina'],
  ['SP', 'São Paulo'],
  ['SE', 'Sergipe'],
  ['TO', 'Tocantins'],
];

export function nomeDoEstado(uf) {
  return ESTADOS.find(([sigla]) => sigla === uf)?.[1] ?? uf;
}

// "São Paulo" e "sao paulo " contam como a mesma cidade (tira acento, espaço e
// maiúscula; apóstrofo e hífen viram espaço). Igual à função da API.
export function simplificar(texto) {
  return String(texto ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// As duas pessoas estão na mesma cidade E no mesmo estado?
// (Existe "São Francisco" em vários estados, por isso o estado também conta.)
export function mesmoLugar(a, b) {
  return a?.uf === b?.uf && simplificar(a?.cidade) === simplificar(b?.cidade);
}

// { cidade: 'Recife', uf: 'PE' } -> "Recife - PE" (ou só o que existir)
export function cidadeEEstado(pessoa) {
  return [pessoa?.cidade, pessoa?.uf].filter(Boolean).join(' - ');
}
