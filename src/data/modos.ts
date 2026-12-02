export type Modo = 'demo' | 'worst' | 'empty' | 'one' | 'huge'
export const MODOS: { id: Modo; rotulo: string }[] = [
  { id: 'demo', rotulo: 'Demo' },
  { id: 'worst', rotulo: 'Pior caso' },
  { id: 'empty', rotulo: 'Vazio' },
  { id: 'one', rotulo: 'Um' },
  { id: 'huge', rotulo: '1.000' },
]
